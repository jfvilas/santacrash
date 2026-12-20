export { ISantacrashInstanceConfig } from '../common/SantacrashTypes'

/** The tab's settings (PLAN §3.4, validated 2026-12-19). */
export interface ISantacrashConfig {
    snow: boolean
    /** Animation; off by itself, too, when the system asks for reduced motion (RF7) */
    motion: boolean
    /** off by default (RF8) */
    sound: boolean
}

export class SantacrashConfig implements ISantacrashConfig {
    snow = true
    motion = true
    sound = false
}

export class SantacrashInstanceConfig {
}
