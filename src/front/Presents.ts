import { EPresentState, IPresent } from '../common/SantacrashTypes'
import { ISceneState } from './scene/SceneTypes'

/*
    D14 (PLAN §3.4): what counts as healthy. Delivered and Wrapping are fine (a rollout does not bring the sleigh
    down); only the crashed ones lower the health and blink Rudolph's nose.
*/

const DELIVERED = new Set<EPresentState>([EPresentState.Wrapped, EPresentState.Opened])
const CRASHED = new Set<EPresentState>([EPresentState.Falling, EPresentState.Broken, EPresentState.Burst, EPresentState.Empty, EPresentState.Coal])

export const isDelivered = (state: EPresentState): boolean => DELIVERED.has(state)
export const isCrashed = (state: EPresentState): boolean => CRASHED.has(state)

/** The state in words, for the tooltip and the panel. */
export const STATE_TEXT: Record<EPresentState, string> = {
    [EPresentState.Wrapped]: 'Running',
    [EPresentState.Wrapping]: 'Pending',
    [EPresentState.Untied]: 'Running, not ready',
    [EPresentState.Falling]: 'CrashLoopBackOff',
    [EPresentState.Broken]: 'Failed',
    [EPresentState.Burst]: 'Out of memory',
    [EPresentState.Empty]: 'Image cannot be pulled',
    [EPresentState.Fading]: 'Terminating',
    [EPresentState.Opened]: 'Completed',
    [EPresentState.Coal]: 'Unknown',
}

export const keyOf = (present: IPresent): string => `${present.namespace}/${present.name}`

/** '3d', '5h', '12m', '40s' since an ISO time; '' when there is none. */
export const ageOf = (iso: string, now = Date.now()): string => {
    const at = Date.parse(iso)
    if (!iso || isNaN(at)) return ''
    const s = Math.max(0, Math.floor((now - at) / 1000))
    if (s >= 86400) return `${Math.floor(s / 86400)}d`
    if (s >= 3600) return `${Math.floor(s / 3600)}h`
    if (s >= 60) return `${Math.floor(s / 60)}m`
    return `${s}s`
}

/** The three numbers of the counter (PRD §5.2), in this order: delivered, crashed, wrapping. */
export const countsOf = (presents: Iterable<IPresent>): [number, number, number] => {
    let delivered = 0
    let crashed = 0
    let wrapping = 0
    for (const p of presents) {
        if (isDelivered(p.state)) delivered++
        else if (isCrashed(p.state)) crashed++
        else wrapping++
    }
    return [delivered, crashed, wrapping]
}

/** What the scene gets: the health always from every pod; the presents, only the broken ones with RF6 on. */
export const sceneStateOf = (presents: Iterable<IPresent>, onlyBroken: boolean): ISceneState => {
    const all = [...presents]
    const crashed = all.filter(p => isCrashed(p.state)).length
    return {
        health: all.length ? 1 - crashed / all.length : 1,
        failing: crashed,
        presents: onlyBroken ? all.filter(p => isCrashed(p.state)) : all,
    }
}
