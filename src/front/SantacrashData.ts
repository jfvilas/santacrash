import { IPresent, IPresentDetail } from '../common/SantacrashTypes'

/** What the tab keeps of the channel (PLAN §3.4, validated 2026-12-19). */
export interface ISantacrashData {
    started: boolean
    /** key 'namespace/name' */
    presents: Map<string, IPresent>
    /** RF6: only the presents in trouble */
    onlyBroken: boolean
    /** key of the present whose panel is open */
    selected?: string
    /** the last answer to Detail (RF4) */
    detail?: IPresentDetail
}

export class SantacrashData implements ISantacrashData {
    started = false
    presents = new Map<string, IPresent>()
    onlyBroken = false
    selected?: string = undefined
    detail?: IPresentDetail = undefined
}
