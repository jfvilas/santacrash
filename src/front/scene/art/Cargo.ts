/*
    What carries the presents besides the sleigh: the sack of each namespace, the wagons hitched behind the
    sleigh when the namespaces do not fit in it (D13), and the elf that wraps the Wrapping presents.
*/

export const SACK_W = 140
export const SACK_H = 110

/** A burlap sack tied at the top. */
export const sackSvg = (): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SACK_W} ${SACK_H}">`
    + `<path d="M22 108 C4 104 2 70 14 50 C22 36 40 28 56 26 L84 26 C100 28 118 36 126 50 C138 70 136 104 118 108 Z" fill="#a67c52"/>`
    + `<path d="M22 108 C10 104 8 76 18 56 C24 44 36 36 50 32" stroke="#8a6440" stroke-width="3" fill="none"/>`
    + `<path d="M118 108 C128 98 130 74 120 56" stroke="#7a5636" stroke-width="10" fill="none" opacity="0.35"/>`
    + `<path d="M30 60 L40 62 M46 80 L56 78 M86 70 L96 72 M70 92 L80 90 M104 88 L112 86 M60 52 L68 54" stroke="#8a6440" stroke-width="1.6" stroke-linecap="round"/>`
    + `<rect x="78" y="74" width="22" height="18" rx="2" fill="#94693f" transform="rotate(-8 89 83)"/>`
    + `<path d="M79 76 l2 2 m3 -2 l2 2 m3 -2 l2 2 m3 -2 l2 2" stroke="#6b4a2b" stroke-width="1" transform="rotate(-8 89 83)"/>`
    + `<path d="M54 26 C50 14 58 6 70 6 C82 6 90 14 86 26 Z" fill="#b48a5e"/>`
    + `<path d="M60 8 C58 14 60 20 62 26 M78 8 C80 14 80 20 78 26" stroke="#8a6440" stroke-width="1.6" fill="none"/>`
    + `<path d="M50 27 C62 31 78 31 90 27" stroke="#6b4a2b" stroke-width="5" fill="none" stroke-linecap="round"/>`
    + `<path d="M88 28 C96 34 98 42 94 48 M90 28 C100 30 104 36 104 42" stroke="#6b4a2b" stroke-width="3" fill="none" stroke-linecap="round"/>`
    + `</svg>`

export const WAGON_W = 210
export const WAGON_H = 130
/** The wagon's cargo bay, in SVG units. */
export const WAGON_CARGO = { left: 16, right: 194, floor: 60 }
/** Where the hitch ropes tie: front (towards the sleigh) and back (towards the next wagon). */
export const WAGON_HITCH_FRONT = { x: 206, y: 86 }
export const WAGON_HITCH_BACK = { x: 6, y: 86 }
/** Centre of the plate on the side, where the scene writes the namespace. */
export const WAGON_LABEL = { x: 100, y: 80 }
/** Height of the runners, to line the wagons up with the sleigh. */
export const WAGON_RUNNERS = 118

const GREEN = '#1f6b46'
const GREEN_DARK = '#124430'
const GOLD = '#e8b73e'
const GOLD_DARK = '#a87e1f'

/** The inside of the wagon: drawn BEHIND the sack and the presents. */
export const wagonInteriorSvg = (): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WAGON_W} ${WAGON_H}">`
    + `<path d="M8 52 L16 42 L194 42 L202 52 Z" fill="${GREEN_DARK}"/>`
    + `</svg>`

/** A small sled hitched behind the sleigh: side panel, trim and runners, drawn IN FRONT of the presents. */
export const wagonSvg = (crashed: boolean): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WAGON_W} ${WAGON_H}">`
    + [36, 104, 172].map(x => `<path d="M${x} 98 L${x} 118" stroke="${GOLD_DARK}" stroke-width="5" stroke-linecap="round"/>`).join('')
    + (crashed
        ? `<path d="M4 118 L150 118 M162 124 L196 122 C206 120 210 112 208 104" stroke="${GOLD}" stroke-width="6" fill="none" stroke-linecap="round"/>`
        : `<path d="M4 118 L192 118 C206 118 214 108 210 96 C208 88 198 88 198 96" stroke="${GOLD}" stroke-width="6" fill="none" stroke-linecap="round"/>`)
    + `<path d="M6 52 L204 52 C206 72 200 92 186 100 L18 100 C10 100 6 94 6 86 Z" fill="${GREEN}"/>`
    + `<path d="M8 90 L200 90 C196 96 192 98 186 100 L18 100 C12 100 8 96 8 90 Z" fill="${GREEN_DARK}" opacity="0.5"/>`
    + `<path d="M6 52 L204 52" stroke="${GOLD}" stroke-width="4.5" stroke-linecap="round"/>`
    + `<rect x="16" y="62" width="168" height="34" rx="6" fill="none" stroke="${GOLD}" stroke-width="2" opacity="0.7"/>`
    + `<path d="M188 60 C196 64 200 72 198 80" stroke="${GOLD}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    + (crashed ? `<path d="M120 54 L126 66 L120 74 L128 88" stroke="${GREEN_DARK}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>` : '')
    + `</svg>`

export const ELF_W = 40
export const ELF_H = 64

/** An elf with a roll of tape, wrapping. Faces left, towards the presents. */
export const elfSvg = (): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ELF_W} ${ELF_H}">`
    + `<path d="M15 50 L13 62 M25 50 L27 62" stroke="#e3192b" stroke-width="5" stroke-linecap="round"/>`
    + `<path d="M15 54 L13 58 M25 54 L27 58" stroke="#ffffff" stroke-width="5" stroke-dasharray="2 2"/>`
    + `<path d="M9 62 L16 62 M24 62 L33 62" stroke="#3a2418" stroke-width="4" stroke-linecap="round"/>`
    + `<path d="M9 52 C9 38 13 32 20 32 C27 32 31 38 31 52 Z" fill="#2f9b4a"/>`
    + `<path d="M8 50 L32 50" stroke="#f2c14e" stroke-width="3"/>`
    + `<path d="M12 36 C6 40 4 44 4 47" stroke="#2f9b4a" stroke-width="5" stroke-linecap="round" fill="none"/>`
    + `<circle cx="4" cy="48" r="5" fill="#efe6c8" stroke="#bdb293" stroke-width="1"/><circle cx="4" cy="48" r="2" fill="#c49a6c"/>`
    + `<circle cx="20" cy="24" r="9" fill="#f6c7a1"/>`
    + `<path d="M11 22 L3 17 L12 26 Z M29 22 L37 17 L28 26 Z" fill="#f2b48b"/>`
    + `<circle cx="17" cy="24" r="1.4" fill="#2b1b14"/><circle cx="23" cy="24" r="1.4" fill="#2b1b14"/>`
    + `<path d="M17 28 Q20 30 23 28" stroke="#8a3b2a" stroke-width="1.2" fill="none" stroke-linecap="round"/>`
    + `<circle cx="14" cy="27" r="1.8" fill="#f19a9a" opacity="0.7"/><circle cx="26" cy="27" r="1.8" fill="#f19a9a" opacity="0.7"/>`
    + `<path d="M10 18 C12 8 22 2 34 4 C28 8 28 12 30 18 Z" fill="#2f9b4a"/>`
    + `<rect x="9" y="16" width="22" height="4" rx="2" fill="#e3192b"/>`
    + `<circle cx="34" cy="4" r="3" fill="#f2c14e"/>`
    + `</svg>`
