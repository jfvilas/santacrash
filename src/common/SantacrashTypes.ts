import { IInstanceMessage } from '@kwirthmagnify/kwirth-common'

export interface ISantacrashInstanceConfig {
}

/** What the front can ask the back (PLAN §3.3). */
export enum ESantacrashCommand {
    /** RF4: the detail panel of a present */
    Detail = 'detail'
}

/** The state of a container, as Kubernetes reports it. */
export enum EContainerState {
    Running = 'running',
    Waiting = 'waiting',
    Terminated = 'terminated'
}

/** front → back */
export interface ISantacrashMessage extends IInstanceMessage {
    msgtype: 'santacrashmessage'
    /** the core refuses a COMMAND without one, before it reaches the channel */
    accessKey: string
    command: ESantacrashCommand
    namespace: string
    name: string
}

/** back → front: only changes, and the answer to Detail */
export interface ISantacrashMessageResponse extends IInstanceMessage {
    msgtype: 'santacrashmessageresponse'
    /** presents that arrive or change */
    presents?: IPresent[]
    /** 'namespace/name' of the ones that go away */
    removed?: string[]
    /** the answer to Detail */
    detail?: IPresentDetail
}

/** RF4: what the detail panel of a present shows. */
export interface IPresentDetail {
    namespace: string
    name: string
    containers: IPresentContainer[]
    /** the last 10, newest first */
    events: IPresentEvent[]
}

export interface IPresentContainer {
    name: string
    init: boolean
    ready: boolean
    state: EContainerState
    reason: string
    /** of the last terminated run, if any */
    exitCode?: number
    restarts: number
}

export interface IPresentEvent {
    /** Normal / Warning, as Kubernetes sends it */
    type: string
    reason: string
    message: string
    time: string
}

/**
 * How a pod looks as a present (PRD §5.1). The back classifies the pod (D4); the front only paints.
 * Validated in PLAN §3.2.
 */
export enum EPresentState {
    /** Running and Ready */
    Wrapped = 'wrapped',
    /** Pending / ContainerCreating */
    Wrapping = 'wrapping',
    /** Running, not Ready */
    Untied = 'untied',
    /** CrashLoopBackOff */
    Falling = 'falling',
    /** Error / Failed */
    Broken = 'broken',
    /** OOMKilled */
    Burst = 'burst',
    /** ImagePullBackOff / ErrImagePull */
    Empty = 'empty',
    /** Terminating */
    Fading = 'fading',
    /** Succeeded */
    Opened = 'opened',
    /** Unknown */
    Coal = 'coal'
}

/** A pod, as a present. */
export interface IPresent {
    namespace: string
    /** the pod */
    name: string
    /** 'Deployment/web', or '' when it has no owner: it picks the wrapping paper */
    owner: string
    state: EPresentState
    /** tape patches on the box */
    restarts: number
    /** the Kubernetes phase, as is (Pending, Running…) */
    phase: string
    /** CrashLoopBackOff, OOMKilled, ErrImagePull…; '' when there is none */
    reason: string
    /** creationTimestamp, ISO: for the age */
    created: string
}
