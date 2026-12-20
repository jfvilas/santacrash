import {
    IInstanceConfig, ISignalMessage, IInstanceMessage, AccessKey, accessKeyDeserialize,
    EClusterType, BackChannelData, EInstanceMessageType,
    EInstanceMessageAction, EInstanceMessageFlow, ESignalMessageLevel,
    IBackChannelRequirements
} from '@kwirthmagnify/kwirth-common'
import { IChannelInstances } from '@kwirthmagnify/kwirth-common'
import { IBackChannelObject, IChannel, IProviderHandle, IProviderSubscriber } from '@kwirthmagnify/kwirth-common-back'
import type { CoreV1Api, CoreV1Event, V1Pod } from '@kubernetes/client-node'
import { Request, Response } from 'express'
import { ESantacrashCommand, IPresent, IPresentDetail, ISantacrashInstanceConfig, ISantacrashMessage, ISantacrashMessageResponse } from '../common/SantacrashTypes'
import { containersOf, eventsOf, podKey, samePresent, toPresent } from './classify'

/*
    The back of Santa Crash (PLAN §3.3).

    WHO is in the scene is the core's call: for a resourced channel it watches the selection itself, checks the
    accessKey and calls addObject for every container of every pod that comes in (the ones already there when
    the channel starts too), and deleteObject when one goes. With the cluster view it calls once, with '*all'.

    HOW each pod is, the core does not say: a pod that goes into CrashLoopBackOff never reaches addObject again.
    That comes from the 'events' provider, which delivers every change of every Pod; the channel keeps the ones
    each instance has. 'events' does not replay what already exists, so the first state of a pod is read once,
    per namespace.

    The front only hears about changes, already classified (D4): which presents arrive or change, which go.
*/

const EVENTS = 'events'
const ALL = '*all'
const DETAIL_EVENTS = 10

interface IInstance {
    instanceId: string
    accessKey: AccessKey
    config: ISantacrashInstanceConfig
    /** cluster view ('*all'): every pod of the cluster */
    cluster: boolean
    /** key 'namespace/name' */
    pods: Map<string, IPresent>
}

/** What the channel uses of the core's ClusterInfo (structural: an extension does not import the core). */
interface ISantacrashClusterInfo {
    coreApi: Pick<CoreV1Api, 'listNamespacedPod' | 'listPodForAllNamespaces'>
    addSubscriber(providerId: string, subscriber: IProviderSubscriber, config: unknown): void
    removeSubscriber(providerId: string, subscriber: IProviderSubscriber): void
    getProvider(providerId: string, subscriber: IProviderSubscriber): IProviderHandle | undefined
}

// 'implements IChannel' is what makes the compiler hold this class to the contract: without it, a method
// the core requires (getInstances, for instance) can be missing and the build still passes.
export class SantacrashChannel implements IChannel {
    readonly channelId = 'santacrash'
    readonly requirements: IBackChannelRequirements = { storage: false, providers: [EVENTS] }

    clusterInfo: ISantacrashClusterInfo
    backChannelObject: IBackChannelObject
    private webSockets: { ws: WebSocket; lastRefresh: number; instances: IInstance[] }[] = []
    private subscribed = false
    /*
        The pods of a namespace being read ('' = the whole cluster). The addObject calls of the pods of one
        namespace arrive one after another: they share the read in flight instead of listing the namespace once
        per pod. Dropped as soon as it settles, so a later pod is never looked for in an old list.
    */
    private reads = new Map<string, Promise<V1Pod[]>>()

    constructor(clusterInfo: unknown, backChannelObject: IBackChannelObject) {
        this.clusterInfo = clusterInfo as ISantacrashClusterInfo
        this.backChannelObject = backChannelObject
    }

    getChannelData = (): BackChannelData => ({
        id: 'santacrash',
        routable: false,
        pauseable: false,
        modifiable: false,
        reconnectable: false,
        metrics: false,
        sources: [EClusterType.KUBERNETES],
        endpoints: [],
        websocket: false,
        cluster: true,
        resourced: true
    })

    getChannelScopeLevel = (scope: string): number => ['', 'none', 'cluster'].indexOf(scope)

    startChannel = async (): Promise<void> => {}
    endpointRequest = async (_endpoint: string, _req: Request, _res: Response): Promise<void> => {}
    websocketRequest = async (_ws: WebSocket): Promise<void> => {}

    /** A Pod changed somewhere in the cluster: the instances that have it (or see the whole cluster) hear about it. */
    processProviderEvent = (providerId: string, event: unknown): void => {
        if (providerId !== EVENTS) return
        const delivery = event as { type: string; obj: V1Pod } | undefined
        const pod = delivery?.obj
        if (!pod || pod.kind !== 'Pod' || !pod.metadata?.name) return
        const key = podKey(pod.metadata.namespace ?? '', pod.metadata.name)
        for (const socket of this.webSockets) {
            for (const instance of socket.instances) {
                if (!instance.cluster && !instance.pods.has(key)) continue
                if (delivery.type === 'DELETED') {
                    if (instance.pods.delete(key)) this.send(socket.ws, instance.instanceId, { removed: [key] })
                }
                else this.upsert(socket.ws, instance, toPresent(pod))
            }
        }
    }

    addObject = async (webSocket: WebSocket, instanceConfig: IInstanceConfig, podNamespace: string, podName: string, _containerName: string): Promise<boolean> => {
        let socket = this.webSockets.find(s => s.ws === webSocket)
        if (!socket) {
            socket = { ws: webSocket, lastRefresh: Date.now(), instances: [] }
            this.webSockets.push(socket)
        }
        let instance = socket.instances.find(i => i.instanceId === instanceConfig.instance)
        if (!instance) {
            instance = {
                instanceId: instanceConfig.instance,
                accessKey: accessKeyDeserialize(instanceConfig.accessKey),
                config: instanceConfig.data as ISantacrashInstanceConfig,
                cluster: false,
                pods: new Map(),
            }
            socket.instances.push(instance)
        }
        this.subscribe()

        if (podNamespace === ALL) {
            instance.cluster = true
            const presents = (await this.readPods('')).map(toPresent)
            for (const present of presents) instance.pods.set(podKey(present.namespace, present.name), present)
            this.send(webSocket, instance.instanceId, { presents })
            return true
        }

        // One call per container: the pod is taken once.
        const key = podKey(podNamespace, podName)
        if (instance.pods.has(key)) return true
        const pod = (await this.readPods(podNamespace)).find(p => p.metadata?.name === podName)
        // Not in the list (created after the read): it enters as just created, and 'events' brings the rest.
        const present = pod ? toPresent(pod) : toPresent({ kind: 'Pod', metadata: { namespace: podNamespace, name: podName }, status: { phase: 'Pending' } })
        if (instance.pods.has(key)) return true
        this.upsert(webSocket, instance, present)
        return true
    }

    deleteObject = async (webSocket: WebSocket, instanceConfig: IInstanceConfig, podNamespace: string, podName: string, _containerName: string): Promise<boolean> => {
        const instance = this.getInstance(webSocket, instanceConfig.instance)
        const key = podKey(podNamespace, podName)
        if (instance?.pods.delete(key)) this.send(webSocket, instance.instanceId, { removed: [key] })
        return true
    }

    processCommand = async (webSocket: WebSocket, instanceMessage: IInstanceMessage): Promise<boolean> => {
        const instance = this.getInstance(webSocket, instanceMessage.instance)
        if (!instance) {
            this.sendSignal(webSocket, EInstanceMessageAction.NONE, EInstanceMessageFlow.RESPONSE, ESignalMessageLevel.ERROR, instanceMessage.instance, 'Instance not found')
            return false
        }
        const message = instanceMessage as ISantacrashMessage
        if (message.msgtype !== 'santacrashmessage') return false
        switch (message.command) {
            case ESantacrashCommand.Detail: {
                // Only pods this instance shows: the core authorized those, not any pod one may name.
                if (!instance.cluster && !instance.pods.has(podKey(message.namespace, message.name))) {
                    this.sendSignal(webSocket, EInstanceMessageAction.COMMAND, EInstanceMessageFlow.RESPONSE, ESignalMessageLevel.ERROR, instance.instanceId, `Pod ${message.namespace}/${message.name} is not in this channel`)
                    return false
                }
                const detail = await this.detail(message.namespace, message.name)
                this.send(webSocket, instance.instanceId, { detail }, EInstanceMessageAction.COMMAND, EInstanceMessageFlow.RESPONSE)
                return true
            }
            default:
                return false
        }
    }

    /** RF4: the containers of the pod and its last Kubernetes Events. Public so the tests can drive it. */
    detail = async (namespace: string, name: string): Promise<IPresentDetail> => {
        const list = await this.clusterInfo.coreApi.listNamespacedPod({ namespace, fieldSelector: `metadata.name=${name}` })
        const pod = list.items[0]
        let events: CoreV1Event[] = []
        try {
            const handle = this.clusterInfo.getProvider(EVENTS, this)
            const read = handle ? await handle.getData({ namespace, kind: 'Pod', name, limit: DETAIL_EVENTS }) : []
            if (Array.isArray(read)) events = read as CoreV1Event[]
        }
        catch (err) {
            this.backChannelObject.logWarning?.(`Events of ${namespace}/${name} could not be read: ${err}`)
        }
        return { namespace, name, containers: pod ? containersOf(pod) : [], events: eventsOf(events, DETAIL_EVENTS) }
    }

    pauseContinueInstance = (_webSocket: WebSocket, _instanceConfig: IInstanceConfig, _action: EInstanceMessageAction): void => {}

    modifyInstance = (_ws: WebSocket, _cfg: IInstanceConfig): void => {}

    stopInstance = (webSocket: WebSocket, instanceConfig: IInstanceConfig): void => {
        this.removeInstance(webSocket, instanceConfig.instance)
        this.sendSignal(webSocket, EInstanceMessageAction.STOP, EInstanceMessageFlow.RESPONSE, ESignalMessageLevel.INFO, instanceConfig.instance, 'Santa Crash stopped')
    }

    removeInstance = (webSocket: WebSocket, instanceId: string): void => {
        const socket = this.webSockets.find(s => s.ws === webSocket)
        if (socket) socket.instances = socket.instances.filter(i => i.instanceId !== instanceId)
        this.unsubscribeIfIdle()
    }

    /** Hot reload: the core calls it before replacing this channel. What is subscribed here must go here. */
    cleanup = (): void => {
        this.webSockets = []
        this.unsubscribeIfIdle()
    }

    /*
        Configuration portability (IExtension): this channel stores nothing of its own (no writeStorage, no
        database), so it does not implement exportConfig/importConfig. What the core stores travels without it.
    */

    containsAsset = (webSocket: WebSocket, podNamespace: string, podName: string, _containerName: string): boolean => {
        const socket = this.webSockets.find(s => s.ws === webSocket)
        return Boolean(socket?.instances.some(i => i.pods.has(podKey(podNamespace, podName))))
    }

    containsInstance = (instanceId: string): boolean =>
        this.webSockets.some(s => s.instances.some(i => i.instanceId === instanceId))

    // What this channel has running, for the Status channel's Plugins tab. A connection counts while it
    // carries an instance: one left with none is on its way out.
    getInstances = (): IChannelInstances => {
        const carrying = this.webSockets.filter(s => s.instances.length > 0)
        return { instances: carrying.reduce((n, s) => n + s.instances.length, 0), connections: carrying.length }
    }

    containsConnection = (webSocket: WebSocket): boolean =>
        Boolean(this.webSockets.find(s => s.ws === webSocket))

    removeConnection = (webSocket: WebSocket): void => {
        this.webSockets = this.webSockets.filter(s => s.ws !== webSocket)
        this.unsubscribeIfIdle()
    }

    refreshConnection = (webSocket: WebSocket): boolean => {
        const socket = this.webSockets.find(s => s.ws === webSocket)
        if (socket) {
            socket.lastRefresh = Date.now()
            return true
        }
        return false
    }

    updateConnection = (newWebSocket: WebSocket, instanceId: string): boolean => {
        for (const entry of this.webSockets) {
            if (entry.instances.some(i => i.instanceId === instanceId)) {
                entry.ws = newWebSocket
                return true
            }
        }
        return false
    }

    /** The pods of a namespace ('' = all), sharing the read in flight. */
    private readPods = (namespace: string): Promise<V1Pod[]> => {
        let read = this.reads.get(namespace)
        if (!read) {
            const api = this.clusterInfo.coreApi
            read = (namespace ? api.listNamespacedPod({ namespace }) : api.listPodForAllNamespaces())
                .then(list => list.items)
                .catch(err => {
                    this.backChannelObject.logError?.(`Pods of '${namespace || 'the cluster'}' could not be read: ${err}`)
                    return []
                })
                .finally(() => this.reads.delete(namespace))
            this.reads.set(namespace, read)
        }
        return read
    }

    /** Keeps the present and tells the front, only when something visible changed. */
    private upsert = (ws: WebSocket, instance: IInstance, present: IPresent): void => {
        const key = podKey(present.namespace, present.name)
        const known = instance.pods.get(key)
        if (known && samePresent(known, present)) return
        instance.pods.set(key, present)
        this.send(ws, instance.instanceId, { presents: [present] })
    }

    private subscribe = (): void => {
        if (this.subscribed) return
        this.clusterInfo.addSubscriber(EVENTS, this, { kinds: ['Pod'], syncInstances: false })
        this.subscribed = true
    }

    private unsubscribeIfIdle = (): void => {
        if (!this.subscribed || this.webSockets.some(s => s.instances.length > 0)) return
        this.clusterInfo.removeSubscriber(EVENTS, this)
        this.subscribed = false
    }

    private send = (ws: WebSocket, instanceId: string, payload: Pick<ISantacrashMessageResponse, 'presents' | 'removed' | 'detail'>,
        action = EInstanceMessageAction.NONE, flow = EInstanceMessageFlow.UNSOLICITED): void => {
        const msg: ISantacrashMessageResponse = {
            channel: 'santacrash',
            action,
            flow,
            type: EInstanceMessageType.DATA,
            instance: instanceId,
            msgtype: 'santacrashmessageresponse',
            ...payload
        }
        ws.send(JSON.stringify(msg))
    }

    private sendSignal = (ws: WebSocket, action: EInstanceMessageAction, flow: EInstanceMessageFlow, level: ESignalMessageLevel, instanceId: string, text: string): void => {
        const msg: ISignalMessage = { action, flow, channel: 'santacrash', instance: instanceId, type: EInstanceMessageType.SIGNAL, text, level }
        ws.send(JSON.stringify(msg))
    }

    private getInstance = (webSocket: WebSocket, instanceId: string): IInstance | undefined => {
        const socket = this.webSockets.find(s => s.ws === webSocket)
        return socket?.instances.find(i => i.instanceId === instanceId)
    }
}
