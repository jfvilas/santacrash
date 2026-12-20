import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import type { CoreV1Event, V1ContainerStatus, V1Pod } from '@kubernetes/client-node'
import type { IInstanceConfig } from '@kwirthmagnify/kwirth-common'
import type { IBackChannelObject } from '@kwirthmagnify/kwirth-common-back'
import { classifyPod, containersOf, eventsOf, isoOf, ownerOf, reasonOf, restartsOf, samePresent, toPresent } from '../src/back/classify'
import { SantacrashChannel } from '../src/back/index'
import { EContainerState, EPresentState, ESantacrashCommand, ISantacrashMessage, ISantacrashMessageResponse } from '../src/common/SantacrashTypes'

/*
    The back of Santa Crash: the classification of PRD §5.1 row by row, plus the odd cases of PLAN §3.3, and the
    channel driven with a fake cluster (no Kubernetes, no socket).
*/

// ── Pod fixtures ──────────────────────────────────────────────────────────────────────────────────────

const running = (name = 'app', ready = true, restartCount = 0): V1ContainerStatus =>
    ({ name, image: 'img', imageID: '', ready, restartCount, state: { running: { startedAt: new Date() } } })

const waiting = (reason: string, name = 'app', restartCount = 0, lastReason?: string): V1ContainerStatus =>
    ({
        name, image: 'img', imageID: '', ready: false, restartCount, state: { waiting: { reason } },
        ...(lastReason ? { lastState: { terminated: { reason: lastReason, exitCode: 137 } } } : {}),
    })

const terminated = (reason: string, exitCode: number, name = 'app'): V1ContainerStatus =>
    ({ name, image: 'img', imageID: '', ready: false, restartCount: 0, state: { terminated: { reason, exitCode } } })

const pod = (phase: string | undefined, statuses: V1ContainerStatus[] = [], extra: Partial<V1Pod> = {}): V1Pod => ({
    kind: 'Pod',
    metadata: { namespace: 'shop', name: 'web-7d9c8-abcde', creationTimestamp: new Date('2026-12-01T10:00:00Z') },
    spec: { containers: statuses.map(s => ({ name: s.name })) },
    status: {
        ...(phase ? { phase } : {}),
        containerStatuses: statuses,
        conditions: [{ type: 'Ready', status: statuses.length > 0 && statuses.every(s => s.ready) ? 'True' : 'False' }],
    },
    ...extra,
})

// ── Classification (PRD §5.1) ─────────────────────────────────────────────────────────────────────────

describe('classifyPod: one row of PRD §5.1 each', () => {
    test('Running and Ready → wrapped', () => assert.equal(classifyPod(pod('Running', [running()])), EPresentState.Wrapped))
    test('Running, not Ready → untied', () => assert.equal(classifyPod(pod('Running', [running('app', false)])), EPresentState.Untied))
    test('Pending, ContainerCreating → wrapping', () => assert.equal(classifyPod(pod('Pending', [waiting('ContainerCreating')])), EPresentState.Wrapping))
    test('Pending, not scheduled yet (no container statuses) → wrapping', () => assert.equal(classifyPod(pod('Pending')), EPresentState.Wrapping))
    test('CrashLoopBackOff → falling', () => assert.equal(classifyPod(pod('Running', [waiting('CrashLoopBackOff', 'app', 5)])), EPresentState.Falling))
    test('Failed → broken', () => assert.equal(classifyPod(pod('Failed', [terminated('Error', 1)])), EPresentState.Broken))
    test('OOMKilled → burst', () => assert.equal(classifyPod(pod('Failed', [terminated('OOMKilled', 137)])), EPresentState.Burst))
    test('ImagePullBackOff → empty', () => assert.equal(classifyPod(pod('Pending', [waiting('ImagePullBackOff')])), EPresentState.Empty))
    test('ErrImagePull → empty', () => assert.equal(classifyPod(pod('Pending', [waiting('ErrImagePull')])), EPresentState.Empty))
    test('InvalidImageName → empty', () => assert.equal(classifyPod(pod('Pending', [waiting('InvalidImageName')])), EPresentState.Empty))
    test('Terminating → fading', () =>
        assert.equal(classifyPod(pod('Running', [running()], { metadata: { name: 'x', namespace: 'y', deletionTimestamp: new Date() } })), EPresentState.Fading))
    test('Succeeded → opened', () => assert.equal(classifyPod(pod('Succeeded', [terminated('Completed', 0)])), EPresentState.Opened))
    test('Unknown → coal', () => assert.equal(classifyPod(pod('Unknown')), EPresentState.Coal))
    test('no phase at all → coal', () => assert.equal(classifyPod(pod(undefined)), EPresentState.Coal))
})

describe('classifyPod: the odd cases (PLAN §3.3)', () => {
    test('Running with one container fine and another crash-looping → falling', () =>
        assert.equal(classifyPod(pod('Running', [running('a'), waiting('CrashLoopBackOff', 'b', 3)])), EPresentState.Falling))
    test('OOM in a loop (CrashLoopBackOff, last run OOMKilled) → burst, not falling: the table says burst', () =>
        assert.equal(classifyPod(pod('Running', [waiting('CrashLoopBackOff', 'app', 4, 'OOMKilled')])), EPresentState.Burst))
    test('CrashLoopBackOff whose last run was a plain error → falling', () =>
        assert.equal(classifyPod(pod('Running', [waiting('CrashLoopBackOff', 'app', 4, 'Error')])), EPresentState.Falling))
    test('init container crash-looping (Init:CrashLoopBackOff, phase Pending) → falling', () =>
        assert.equal(classifyPod(pod('Pending', [], { status: { phase: 'Pending', initContainerStatuses: [waiting('CrashLoopBackOff', 'init', 2)] } })), EPresentState.Falling))
    test('init container failed (Init:Error, phase Pending) → broken', () =>
        assert.equal(classifyPod(pod('Pending', [], { status: { phase: 'Pending', initContainerStatuses: [terminated('Error', 1, 'init')] } })), EPresentState.Broken))
    test('init container that finished fine does not count as a failure', () =>
        assert.equal(classifyPod(pod('Pending', [], { status: { phase: 'Pending', initContainerStatuses: [terminated('Completed', 0, 'init')], containerStatuses: [waiting('PodInitializing')] } })), EPresentState.Wrapping))
    test('evicted (Failed, reason Evicted, no statuses) → broken, reason Evicted', () => {
        const evicted = pod('Failed', [], { status: { phase: 'Failed', reason: 'Evicted' } })
        assert.equal(classifyPod(evicted), EPresentState.Broken)
        assert.equal(reasonOf(evicted), 'Evicted')
    })
    test('CreateContainerConfigError (a missing ConfigMap) → broken', () =>
        assert.equal(classifyPod(pod('Pending', [waiting('CreateContainerConfigError')])), EPresentState.Broken))
    test('RunContainerError → broken', () => assert.equal(classifyPod(pod('Running', [waiting('RunContainerError')])), EPresentState.Broken))
    test('a restartPolicy Never container that exited with an error in a Running pod → broken', () =>
        assert.equal(classifyPod(pod('Running', [running('a'), terminated('Error', 2, 'b')])), EPresentState.Broken))
    test('Terminating wins over everything, even a crash loop', () =>
        assert.equal(classifyPod(pod('Running', [waiting('CrashLoopBackOff')], { metadata: { name: 'x', deletionTimestamp: new Date() } })), EPresentState.Fading))
    test('a deletionTimestamp that arrives as a string (raw watch object) also counts', () => {
        const raw = pod('Running', [running()])
        raw.metadata = { name: 'x', deletionTimestamp: '2026-12-19T10:00:00Z' as unknown as Date }
        assert.equal(classifyPod(raw), EPresentState.Fading)
    })
    test('ImagePull beats a start error in another container', () =>
        assert.equal(classifyPod(pod('Pending', [waiting('CreateContainerConfigError', 'a'), waiting('ErrImagePull', 'b')])), EPresentState.Empty))
})

describe('reason, restarts, owner, timestamps', () => {
    test('reason: the waiting reason', () => assert.equal(reasonOf(pod('Running', [waiting('CrashLoopBackOff')])), 'CrashLoopBackOff'))
    test('reason: OOMKilled for an OOM in a loop, not CrashLoopBackOff', () => assert.equal(reasonOf(pod('Running', [waiting('CrashLoopBackOff', 'app', 1, 'OOMKilled')])), 'OOMKilled'))
    test('reason: the terminated reason of a failed run', () => assert.equal(reasonOf(pod('Running', [terminated('Error', 1)])), 'Error'))
    test('reason: Terminating', () => assert.equal(reasonOf(pod('Running', [running()], { metadata: { deletionTimestamp: new Date() } })), 'Terminating'))
    test('reason: none for a healthy pod', () => assert.equal(reasonOf(pod('Running', [running()])), ''))
    test('restarts: init containers and containers added up', () =>
        assert.equal(restartsOf(pod('Running', [running('a', true, 2), running('b', true, 3)], { status: { phase: 'Running', initContainerStatuses: [{ ...terminated('Completed', 0, 'i'), restartCount: 1 }], containerStatuses: [running('a', true, 2), running('b', true, 3)] } })), 6))
    test('owner: a ReplicaSet counts as its Deployment', () =>
        assert.equal(ownerOf(pod('Running', [], { metadata: { ownerReferences: [{ kind: 'ReplicaSet', name: 'web-7d9c8', apiVersion: 'apps/v1', uid: 'u' }] } })), 'Deployment/web'))
    test('owner: a ReplicaSet of a Deployment with dashes in its name', () =>
        assert.equal(ownerOf(pod('Running', [], { metadata: { ownerReferences: [{ kind: 'ReplicaSet', name: 'my-web-app-5f6b7c', apiVersion: 'apps/v1', uid: 'u' }] } })), 'Deployment/my-web-app'))
    test('owner: a StatefulSet stays as it is', () =>
        assert.equal(ownerOf(pod('Running', [], { metadata: { ownerReferences: [{ kind: 'StatefulSet', name: 'db', apiVersion: 'apps/v1', uid: 'u' }] } })), 'StatefulSet/db'))
    test('owner: none', () => assert.equal(ownerOf(pod('Running')), ''))
    test('isoOf: Date, string, missing and garbage', () => {
        assert.equal(isoOf(new Date('2026-12-19T10:00:00Z')), '2026-12-19T10:00:00.000Z')
        assert.equal(isoOf('2026-12-19T10:00:00Z'), '2026-12-19T10:00:00.000Z')
        assert.equal(isoOf(undefined), '')
        assert.equal(isoOf('not a date'), '')
    })
    test('toPresent: every field', () => {
        const p = toPresent(pod('Running', [waiting('CrashLoopBackOff', 'app', 7)], { metadata: { namespace: 'shop', name: 'web-1', creationTimestamp: new Date('2026-12-01T10:00:00Z'), ownerReferences: [{ kind: 'ReplicaSet', name: 'web-7d9c8', apiVersion: 'apps/v1', uid: 'u' }] } }))
        assert.deepEqual(p, { namespace: 'shop', name: 'web-1', owner: 'Deployment/web', state: EPresentState.Falling, restarts: 7, phase: 'Running', reason: 'CrashLoopBackOff', created: '2026-12-01T10:00:00.000Z' })
    })
    test('samePresent: equal, and different in each visible field', () => {
        const a = toPresent(pod('Running', [running()]))
        assert.equal(samePresent(a, { ...a }), true)
        for (const change of [{ state: EPresentState.Untied }, { restarts: 1 }, { reason: 'x' }, { phase: 'Pending' }, { owner: 'Job/x' }, { created: '' }]) {
            assert.equal(samePresent(a, { ...a, ...change }), false, JSON.stringify(change))
        }
    })
})

describe('detail pieces (RF4)', () => {
    test('containersOf: init ones first, with state, reason, exit code and restarts', () => {
        const p = pod('Running', [running('web'), waiting('CrashLoopBackOff', 'sidecar', 4, 'Error')], {
            spec: { initContainers: [{ name: 'migrate' }], containers: [{ name: 'web' }, { name: 'sidecar' }] },
        })
        p.status = { ...p.status, initContainerStatuses: [terminated('Completed', 0, 'migrate')] }
        assert.deepEqual(containersOf(p), [
            { name: 'migrate', init: true, ready: false, state: EContainerState.Terminated, reason: 'Completed', exitCode: 0, restarts: 0 },
            { name: 'web', init: false, ready: true, state: EContainerState.Running, reason: '', restarts: 0 },
            { name: 'sidecar', init: false, ready: false, state: EContainerState.Waiting, reason: 'CrashLoopBackOff', exitCode: 137, restarts: 4 },
        ])
    })
    test('containersOf: a container with no status yet is waiting', () =>
        assert.deepEqual(containersOf(pod('Pending', [], { spec: { containers: [{ name: 'app' }] } })), [
            { name: 'app', init: false, ready: false, state: EContainerState.Waiting, reason: '', restarts: 0 },
        ]))
    test('eventsOf: newest first, limited, with the time from whichever field there is', () => {
        const events = [
            { type: 'Normal', reason: 'Pulled', message: 'a', lastTimestamp: '2026-12-19T10:00:00Z' },
            { type: 'Warning', reason: 'BackOff', message: 'b', eventTime: '2026-12-19T10:05:00Z' },
            { type: 'Normal', reason: 'Scheduled', message: 'c', metadata: { creationTimestamp: '2026-12-19T09:00:00Z' } },
        ] as unknown as CoreV1Event[]
        const out = eventsOf(events, 2)
        assert.deepEqual(out.map(e => e.reason), ['BackOff', 'Pulled'])
        assert.equal(out[0].time, '2026-12-19T10:05:00.000Z')
    })
})

// ── The channel, with a fake cluster ──────────────────────────────────────────────────────────────────

const fakeSocket = () => {
    const sent: (ISantacrashMessageResponse & { text?: string; level?: string })[] = []
    const ws = { send: (s: string) => { sent.push(JSON.parse(s)) } } as unknown as WebSocket
    return { ws, sent }
}

const fakeCluster = (pods: V1Pod[], events: unknown[] = []) => {
    const calls = { listNamespaced: 0, listAll: 0, subscribed: 0, unsubscribed: 0, eventsAsked: [] as Record<string, unknown>[] }
    const clusterInfo = {
        coreApi: {
            listNamespacedPod: async (p: { namespace: string; fieldSelector?: string }) => {
                calls.listNamespaced++
                const name = p.fieldSelector?.replace('metadata.name=', '')
                return { items: pods.filter(x => x.metadata?.namespace === p.namespace && (!name || x.metadata?.name === name)) }
            },
            listPodForAllNamespaces: async () => {
                calls.listAll++
                return { items: pods }
            },
        },
        addSubscriber: () => { calls.subscribed++ },
        removeSubscriber: () => { calls.unsubscribed++ },
        getProvider: () => ({ getData: async (r: Record<string, unknown>) => { calls.eventsAsked.push(r); return events } }),
    }
    return { clusterInfo, calls }
}

const backObject = { logWarning: () => {}, logError: () => {}, logInfo: () => {} } as unknown as IBackChannelObject
const config = (instance = 'i1') => ({ instance, accessKey: 'id|permanent|cluster::::', data: {} }) as unknown as IInstanceConfig

const named = (namespace: string, name: string, phase: string, statuses: V1ContainerStatus[]): V1Pod =>
    pod(phase, statuses, { metadata: { namespace, name, creationTimestamp: new Date('2026-12-01T10:00:00Z') } })

describe('SantacrashChannel', () => {
    test('declares cluster and resourced (D2) and needs the events provider', () => {
        const ch = new SantacrashChannel(fakeCluster([]).clusterInfo, backObject)
        assert.equal(ch.getChannelData().cluster, true)
        assert.equal(ch.getChannelData().resourced, true)
        assert.deepEqual(ch.requirements.providers, ['events'])
    })

    test('addObject: one present per pod (not per container), and one read per namespace for pods arriving together', async () => {
        const pods = [named('shop', 'a', 'Running', [running('c1'), running('c2')]), named('shop', 'b', 'Pending', [waiting('ContainerCreating')])]
        const { clusterInfo, calls } = fakeCluster(pods)
        const ch = new SantacrashChannel(clusterInfo, backObject)
        const { ws, sent } = fakeSocket()
        await Promise.all([
            ch.addObject(ws, config(), 'shop', 'a', 'c1'),
            ch.addObject(ws, config(), 'shop', 'a', 'c2'),
            ch.addObject(ws, config(), 'shop', 'b', 'c1'),
        ])
        assert.equal(calls.listNamespaced, 1)
        assert.equal(calls.subscribed, 1)
        const presents = sent.flatMap(m => m.presents ?? [])
        assert.deepEqual(presents.map(p => `${p.name}:${p.state}`).sort(), ['a:wrapped', 'b:wrapping'])
        assert.equal(ch.containsAsset(ws, 'shop', 'a', 'c1'), true)
        assert.equal(ch.containsAsset(ws, 'shop', 'zz', 'c1'), false)
    })

    test('addObject of a pod the read did not see yet: enters as just created', async () => {
        const { clusterInfo } = fakeCluster([])
        const ch = new SantacrashChannel(clusterInfo, backObject)
        const { ws, sent } = fakeSocket()
        await ch.addObject(ws, config(), 'shop', 'new', 'c')
        assert.equal(sent[0].presents?.[0].state, EPresentState.Wrapping)
    })

    test('events: a change of a pod in the instance is sent once; the same state again is not; other pods are ignored', async () => {
        const { clusterInfo } = fakeCluster([named('shop', 'a', 'Running', [running()])])
        const ch = new SantacrashChannel(clusterInfo, backObject)
        const { ws, sent } = fakeSocket()
        await ch.addObject(ws, config(), 'shop', 'a', 'c')
        sent.length = 0
        const crash = named('shop', 'a', 'Running', [waiting('CrashLoopBackOff', 'app', 1)])
        ch.processProviderEvent('events', { type: 'MODIFIED', obj: crash })
        ch.processProviderEvent('events', { type: 'MODIFIED', obj: crash })
        ch.processProviderEvent('events', { type: 'MODIFIED', obj: named('other', 'x', 'Running', [waiting('CrashLoopBackOff')]) })
        ch.processProviderEvent('metrics', { type: 'MODIFIED', obj: crash })
        ch.processProviderEvent('events', { type: 'MODIFIED', obj: { ...crash, kind: 'Deployment' } })
        assert.equal(sent.length, 1)
        assert.equal(sent[0].presents?.[0].state, EPresentState.Falling)
    })

    test('events DELETED and deleteObject: removed once', async () => {
        const { clusterInfo } = fakeCluster([named('shop', 'a', 'Running', [running()])])
        const ch = new SantacrashChannel(clusterInfo, backObject)
        const { ws, sent } = fakeSocket()
        await ch.addObject(ws, config(), 'shop', 'a', 'c')
        sent.length = 0
        ch.processProviderEvent('events', { type: 'DELETED', obj: named('shop', 'a', 'Running', [running()]) })
        await ch.deleteObject(ws, config(), 'shop', 'a', '')
        assert.deepEqual(sent.map(m => m.removed), [['shop/a']])
    })

    test('cluster view (*all): the whole cluster at once, and new pods from events enter', async () => {
        const { clusterInfo, calls } = fakeCluster([named('a', 'p1', 'Running', [running()]), named('b', 'p2', 'Failed', [terminated('Error', 1)])])
        const ch = new SantacrashChannel(clusterInfo, backObject)
        const { ws, sent } = fakeSocket()
        await ch.addObject(ws, config(), '*all', '*all', '*all')
        assert.equal(calls.listAll, 1)
        assert.equal(sent[0].presents?.length, 2)
        ch.processProviderEvent('events', { type: 'ADDED', obj: named('c', 'p3', 'Pending', [waiting('ContainerCreating')]) })
        assert.equal(sent[1].presents?.[0].name, 'p3')
    })

    test('Detail: containers and events of a pod of the instance; refused for one that is not', async () => {
        const p = named('shop', 'a', 'Running', [waiting('CrashLoopBackOff', 'app', 3, 'Error')])
        const events = [{ type: 'Warning', reason: 'BackOff', message: 'Back-off restarting', lastTimestamp: '2026-12-19T10:00:00Z' }]
        const { clusterInfo, calls } = fakeCluster([p], events)
        const ch = new SantacrashChannel(clusterInfo, backObject)
        const { ws, sent } = fakeSocket()
        await ch.addObject(ws, config(), 'shop', 'a', 'app')
        sent.length = 0
        const ask = (namespace: string, name: string) =>
            ({ instance: 'i1', msgtype: 'santacrashmessage', command: ESantacrashCommand.Detail, namespace, name }) as unknown as ISantacrashMessage
        assert.equal(await ch.processCommand(ws, ask('shop', 'a')), true)
        assert.equal(sent[0].detail?.containers[0].reason, 'CrashLoopBackOff')
        assert.equal(sent[0].detail?.containers[0].exitCode, 137)
        assert.equal(sent[0].detail?.events[0].reason, 'BackOff')
        assert.deepEqual(calls.eventsAsked[0], { namespace: 'shop', kind: 'Pod', name: 'a', limit: 10 })
        assert.equal(await ch.processCommand(ws, ask('kube-system', 'secret-pod')), false)
        assert.equal(sent[1].type, 'signal')
    })

    test('subscribes with the first instance, unsubscribes with the last, and cleanup() unsubscribes (hot reload)', async () => {
        const { clusterInfo, calls } = fakeCluster([named('shop', 'a', 'Running', [running()])])
        const ch = new SantacrashChannel(clusterInfo, backObject)
        const one = fakeSocket()
        const two = fakeSocket()
        await ch.addObject(one.ws, config('i1'), 'shop', 'a', 'c')
        await ch.addObject(two.ws, config('i2'), 'shop', 'a', 'c')
        assert.equal(calls.subscribed, 1)
        ch.removeInstance(one.ws, 'i1')
        assert.equal(calls.unsubscribed, 0)
        ch.removeConnection(two.ws)
        assert.equal(calls.unsubscribed, 1)
        await ch.addObject(one.ws, config('i3'), 'shop', 'a', 'c')
        ch.cleanup()
        assert.equal(calls.unsubscribed, 2)
        assert.deepEqual(ch.getInstances(), { instances: 0, connections: 0 })
    })
})
