import type { CoreV1Event, V1ContainerStatus, V1Pod } from '@kubernetes/client-node'
import { EContainerState, EPresentState, IPresent, IPresentContainer, IPresentEvent } from '../common/SantacrashTypes'

/*
    From a Kubernetes Pod to a present (PRD §5.1, PLAN §3.3). Pure functions: no cluster, no socket, so every
    row of the table has its test (tests/back.test.ts).

    The Pod may come from the client library (timestamps as Date) or straight from a watch, as the 'events'
    provider delivers it (timestamps as ISO strings): both are read the same way.
*/

const IMAGE_PULL = new Set(['ImagePullBackOff', 'ErrImagePull', 'InvalidImageName', 'ErrImageNeverPull'])
const START_ERRORS = new Set(['CreateContainerConfigError', 'CreateContainerError', 'RunContainerError'])

/** Init containers first, then the others: the order Kubernetes runs them in. */
const statusesOf = (pod: V1Pod): V1ContainerStatus[] => [...(pod.status?.initContainerStatuses ?? []), ...(pod.status?.containerStatuses ?? [])]

/** Killed for memory now, or crash-looping because the last run was killed for memory. */
const oomKilled = (s: V1ContainerStatus): boolean =>
    s.state?.terminated?.reason === 'OOMKilled' ||
    (s.state?.waiting?.reason === 'CrashLoopBackOff' && s.lastState?.terminated?.reason === 'OOMKilled')

/** A container that ran and finished badly (Init:Error, a restartPolicy: Never container that failed). */
const failedRun = (s: V1ContainerStatus): boolean => s.state?.terminated !== undefined && s.state.terminated.exitCode !== 0

/**
 * How a pod looks as a present. The order matters, and it is the one validated in PLAN §3.3:
 * Terminating → Succeeded → Unknown → OOMKilled (also the crash-looping one: the table says burst) →
 * CrashLoopBackOff → image pull → start errors and Failed → Pending → Running Ready / not Ready.
 */
export const classifyPod = (pod: V1Pod): EPresentState => {
    if (pod.metadata?.deletionTimestamp) return EPresentState.Fading
    const phase = pod.status?.phase
    if (phase === 'Succeeded') return EPresentState.Opened
    if (!phase || phase === 'Unknown') return EPresentState.Coal
    const statuses = statusesOf(pod)
    const waiting = statuses.map(s => s.state?.waiting?.reason ?? '')
    if (statuses.some(oomKilled)) return EPresentState.Burst
    if (waiting.includes('CrashLoopBackOff')) return EPresentState.Falling
    if (waiting.some(r => IMAGE_PULL.has(r))) return EPresentState.Empty
    if (phase === 'Failed' || waiting.some(r => START_ERRORS.has(r)) || statuses.some(failedRun)) return EPresentState.Broken
    if (phase === 'Pending') return EPresentState.Wrapping
    const ready = pod.status?.conditions?.find(c => c.type === 'Ready')?.status === 'True'
    return ready ? EPresentState.Wrapped : EPresentState.Untied
}

/** The word the tooltip shows next to the state: why it looks the way it does. */
export const reasonOf = (pod: V1Pod): string => {
    if (pod.metadata?.deletionTimestamp) return 'Terminating'
    const statuses = statusesOf(pod)
    if (statuses.some(oomKilled)) return 'OOMKilled'
    const waiting = statuses.map(s => s.state?.waiting?.reason ?? '').find(r => r !== '')
    if (waiting) return waiting
    const failed = statuses.find(failedRun)
    if (failed) return failed.state?.terminated?.reason ?? 'Error'
    return pod.status?.reason ?? ''
}

export const restartsOf = (pod: V1Pod): number => statusesOf(pod).reduce((sum, s) => sum + (s.restartCount ?? 0), 0)

/**
 * The owner, which picks the wrapping paper. A ReplicaSet 'web-7d9c8' counts as 'Deployment/web' (the naming
 * convention the core relies on too), so that a new rollout does not change the paper of its presents.
 */
export const ownerOf = (pod: V1Pod): string => {
    const ref = pod.metadata?.ownerReferences?.[0]
    if (!ref) return ''
    if (ref.kind === 'ReplicaSet') {
        const match = /^(.+)-[a-z0-9]+$/.exec(ref.name)
        if (match) return `Deployment/${match[1]}`
    }
    return `${ref.kind}/${ref.name}`
}

/** A timestamp as ISO, whether it came as a Date or as a string; '' when it is missing or not a date. */
export const isoOf = (value: Date | string | undefined): string => {
    if (value === undefined) return ''
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

export const podKey = (namespace: string, name: string): string => `${namespace}/${name}`

export const toPresent = (pod: V1Pod): IPresent => ({
    namespace: pod.metadata?.namespace ?? '',
    name: pod.metadata?.name ?? '',
    owner: ownerOf(pod),
    state: classifyPod(pod),
    restarts: restartsOf(pod),
    phase: pod.status?.phase ?? '',
    reason: reasonOf(pod),
    created: isoOf(pod.metadata?.creationTimestamp),
})

/** Whether the front has to hear about it: any visible field changed. */
export const samePresent = (a: IPresent, b: IPresent): boolean =>
    a.state === b.state && a.restarts === b.restarts && a.reason === b.reason && a.phase === b.phase && a.owner === b.owner && a.created === b.created

/** RF4: every container of the pod, init ones first, with what Kubernetes says of each. */
export const containersOf = (pod: V1Pod): IPresentContainer[] => {
    const one = (name: string, init: boolean, statuses: V1ContainerStatus[] | undefined): IPresentContainer => {
        const s = statuses?.find(c => c.name === name)
        const state = s?.state?.running ? EContainerState.Running : s?.state?.terminated ? EContainerState.Terminated : EContainerState.Waiting
        const exitCode = s?.state?.terminated?.exitCode ?? s?.lastState?.terminated?.exitCode
        return {
            name,
            init,
            ready: s?.ready ?? false,
            state,
            reason: s?.state?.waiting?.reason ?? s?.state?.terminated?.reason ?? s?.lastState?.terminated?.reason ?? '',
            ...(exitCode !== undefined ? { exitCode } : {}),
            restarts: s?.restartCount ?? 0,
        }
    }
    return [
        ...(pod.spec?.initContainers ?? []).map(c => one(c.name, true, pod.status?.initContainerStatuses)),
        ...(pod.spec?.containers ?? []).map(c => one(c.name, false, pod.status?.containerStatuses)),
    ]
}

/** RF4: the pod's Kubernetes Events, newest first, at most `limit`. */
export const eventsOf = (events: CoreV1Event[], limit = 10): IPresentEvent[] =>
    events
        .map(e => ({
            type: e.type ?? '',
            reason: e.reason ?? '',
            message: e.message ?? '',
            time: isoOf(e.eventTime ?? e.lastTimestamp ?? e.firstTimestamp ?? e.metadata?.creationTimestamp),
        }))
        .sort((a, b) => b.time.localeCompare(a.time))
        .slice(0, limit)
