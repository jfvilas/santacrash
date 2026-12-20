import { EPresentState } from '../../../common/SantacrashTypes'

/*
    A present, front view, in each of the states of PRD §5.1. The box sits on the bottom of the viewBox; the bow
    (or whatever comes out of the box) uses the top. Six wrapping papers: the scene picks one per owner, so the
    pods of one Deployment share their paper.

    Fading (Terminating) and Falling (CrashLoopBackOff) are drawn as a wrapped present: the scene makes them
    fade, or fall off the sleigh, and paints a fallen one as Broken once it hits the snow.
*/

export const PRESENT_W = 60
export const PRESENT_H = 64
export const PAPERS = 6

/* The six papers, by index: paper colour, ribbon colour, colour of the motif and which motif. */
const PAPER = ['#d7263d', '#2a9d58', '#2f6fd0', '#7b4bc4', '#f0b429', '#1fa6a0']
const RIBBON = ['#f2c14e', '#e3192b', '#eef3fa', '#f2c14e', '#d7263d', '#ffffff']
const MOTIF_INK = ['#ffffff', '#ffffff', '#ffd84d', '#f3e9ff', '#fff6d6', '#d9fffb']
const MOTIF = [0, 1, 2, 0, 1, 2]

const CARDBOARD = '#c49a6c'
const CARDBOARD_DARK = '#8f6a43'
const TAPE = '#efe6c8'
const INK = '#2b1b14'

/** The paper pattern: dots, diagonal stripes or little stars. */
const pattern = (i: number): string => {
    const ink = MOTIF_INK[i]
    let motif = ''
    switch (MOTIF[i]) {
        case 0:
            motif = `<circle cx="3" cy="3" r="1.6" fill="${ink}" opacity="0.75"/><circle cx="9" cy="9" r="1.6" fill="${ink}" opacity="0.75"/>`
            break
        case 1:
            motif = `<path d="M-2 4 L4 -2 M-2 10 L10 -2 M4 14 L14 4" stroke="${ink}" stroke-width="2" opacity="0.55"/>`
            break
        default:
            motif = `<path d="M6 2 L7.2 5 L10.4 5.2 L7.9 7.2 L8.8 10.3 L6 8.5 L3.2 10.3 L4.1 7.2 L1.6 5.2 L4.8 5 Z" fill="${ink}" opacity="0.85"/>`
    }
    return `<defs><pattern id="paper" width="12" height="12" patternUnits="userSpaceOnUse">`
        + `<rect width="12" height="12" fill="${PAPER[i]}"/>${motif}</pattern></defs>`
}

const shade = (): string =>
    `<rect x="41" y="27" width="11" height="33" fill="#000" opacity="0.13"/>`

const bow = (ribbon: string): string =>
    `<path d="M30 17 C24 8 12 6 13 13 C14 19 24 19 30 17 Z" fill="${ribbon}" stroke="#000" stroke-opacity="0.15" stroke-width="0.8"/>`
    + `<path d="M30 17 C36 8 48 6 47 13 C46 19 36 19 30 17 Z" fill="${ribbon}" stroke="#000" stroke-opacity="0.15" stroke-width="0.8"/>`
    + `<path d="M28 18 L23 27 M32 18 L37 27" stroke="${ribbon}" stroke-width="3" stroke-linecap="round"/>`
    + `<circle cx="30" cy="17.5" r="3.6" fill="${ribbon}" stroke="#000" stroke-opacity="0.2" stroke-width="0.8"/>`

/** The box, closed: body, lid and ribbon. */
const box = (ribbon: string): string =>
    `<rect x="8" y="27" width="44" height="33" rx="1.5" fill="url(#paper)"/>`
    + shade()
    + `<rect x="26" y="27" width="8" height="33" fill="${ribbon}"/>`
    + `<rect x="5" y="20" width="50" height="9" rx="2" fill="url(#paper)"/>`
    + `<rect x="5" y="26" width="50" height="3" fill="#000" opacity="0.15"/>`
    + `<rect x="26" y="20" width="8" height="9" fill="${ribbon}"/>`

/** Tape patches, one per restart, up to three. */
const patches = (restarts: number): string =>
    [
        `<rect x="10" y="36" width="16" height="5" fill="${TAPE}" opacity="0.92" transform="rotate(-28 18 38)"/>`,
        `<rect x="35" y="45" width="15" height="5" fill="${TAPE}" opacity="0.92" transform="rotate(22 42 47)"/>`,
        `<rect x="12" y="50" width="14" height="5" fill="${TAPE}" opacity="0.92" transform="rotate(8 19 52)"/>`,
    ].slice(0, Math.max(0, Math.min(3, restarts))).join('')

const wrapped = (ribbon: string): string => box(ribbon) + bow(ribbon)

/** Half wrapped: the cardboard still shows, a roll of tape on the side. */
const wrapping = (ribbon: string): string =>
    `<rect x="8" y="27" width="44" height="33" rx="1.5" fill="${CARDBOARD}"/>`
    + `<path d="M8 27 L31 27 L28 34 L32 40 L27 47 L31 53 L28 60 L8 60 Z" fill="url(#paper)"/>`
    + `<path d="M8 27 L4 17 L20 17 L24 27 Z M52 27 L56 17 L40 17 L36 27 Z" fill="${CARDBOARD_DARK}"/>`
    + `<path d="M8 27 L52 27" stroke="${CARDBOARD_DARK}" stroke-width="1.5"/>`
    + `<rect x="30" y="30" width="18" height="4" fill="${TAPE}" opacity="0.9"/>`
    + shade()
    + `<circle cx="46" cy="53" r="6" fill="${TAPE}" stroke="#bdb293" stroke-width="1.2"/><circle cx="46" cy="53" r="2.6" fill="${CARDBOARD}"/>`
    + `<path d="M8 40 C0 44 2 54 6 60" stroke="${ribbon}" stroke-width="3" fill="none" stroke-linecap="round"/>`

/** The bow came undone: the ribbon ends wave in the wind. */
const untied = (ribbon: string): string =>
    box(ribbon)
    + `<path d="M30 21 C24 12 18 14 13 6 C10 2 6 4 4 2" stroke="${ribbon}" stroke-width="4" fill="none" stroke-linecap="round"/>`
    + `<path d="M30 21 C38 14 42 16 48 8 C51 4 55 6 58 3" stroke="${ribbon}" stroke-width="4" fill="none" stroke-linecap="round"/>`

/** Dented and torn: cardboard shows through, the lid is knocked off, the bow fell to the floor. */
const broken = (ribbon: string): string =>
    `<path d="M8 30 L22 28 L27 33 L52 31 L50 60 L9 60 Z" fill="url(#paper)"/>`
    + `<path d="M40 31 L52 31 L51 46 L44 41 Z" fill="${CARDBOARD}"/>`
    + `<path d="M12 48 L20 44 L24 52 L18 58 L11 56 Z" fill="${CARDBOARD}"/>`
    + `<path d="M26 33 L30 40 L26 46 L31 53 L28 60" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`
    + `<rect x="27" y="40" width="7" height="20" fill="${ribbon}" transform="rotate(4 30 50)"/>`
    + `<g transform="rotate(-24 14 22)"><rect x="2" y="16" width="38" height="8" rx="2" fill="url(#paper)"/><rect x="2" y="21" width="38" height="3" fill="#000" opacity="0.18"/></g>`
    + `<path d="M48 57 C44 52 38 53 40 57 C42 60 46 59 48 57 Z M48 57 C52 52 58 53 56 57 C54 60 50 59 48 57 Z" fill="${ribbon}"/>`

/** Burst from the inside: the lid gone, paper shreds and confetti in the air. */
const burst = (paper: string, ribbon: string): string =>
    `<path d="M8 34 L13 28 L17 35 L22 26 L27 34 L32 25 L37 33 L42 27 L46 34 L52 29 L52 60 L8 60 Z" fill="url(#paper)"/>`
    + shade()
    + `<rect x="26" y="31" width="8" height="29" fill="${ribbon}"/>`
    + `<path d="M13 28 L6 17 M22 26 L20 10 M32 25 L36 7 M42 27 L50 13 M52 29 L59 22" stroke="${paper}" stroke-width="3.5" stroke-linecap="round"/>`
    + `<path d="M9 9 l3 1 M24 3 l2 3 M45 4 l-3 2 M55 12 l2 3 M15 2 l1 3 M38 15 l3 -1 M4 24 l3 0" stroke="${ribbon}" stroke-width="2.4" stroke-linecap="round"/>`
    + `<circle cx="18" cy="16" r="1.8" fill="#4fc3f7"/><circle cx="42" cy="18" r="1.8" fill="#ff7eb6"/><circle cx="30" cy="5" r="1.8" fill="#9ccc65"/><circle cx="52" cy="6" r="1.6" fill="#ffd84d"/><circle cx="7" cy="14" r="1.6" fill="#ff7eb6"/>`

/** Open and empty: the lid leans on the side, a question mark floats over it. */
const empty = (ribbon: string): string =>
    `<path d="M8 27 L52 27 L48 21 L12 21 Z" fill="#3a2a20"/>`
    + `<rect x="8" y="27" width="44" height="33" rx="1.5" fill="url(#paper)"/>`
    + shade()
    + `<rect x="26" y="27" width="8" height="33" fill="${ribbon}"/>`
    + `<g transform="rotate(14 54 40)"><rect x="50" y="22" width="9" height="38" rx="2" fill="url(#paper)"/><rect x="50" y="22" width="9" height="38" rx="2" fill="#000" opacity="0.2"/></g>`
    + `<text x="30" y="17" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="19" fill="#ffffff" stroke="${INK}" stroke-width="2.4" paint-order="stroke">?</text>`

/** Delivered and opened: flaps open, a sparkle coming out. */
const opened = (ribbon: string): string =>
    `<path d="M8 27 L52 27 L48 22 L12 22 Z" fill="#fff3d0"/>`
    + `<path d="M8 27 L0 19 L13 17 L18 27 Z M52 27 L60 19 L47 17 L42 27 Z" fill="url(#paper)"/>`
    + `<rect x="8" y="27" width="44" height="33" rx="1.5" fill="url(#paper)"/>`
    + shade()
    + `<rect x="26" y="27" width="8" height="33" fill="${ribbon}"/>`
    + `<path d="M30 4 L32 10 L38 12 L32 14 L30 20 L28 14 L22 12 L28 10 Z" fill="#ffe066"/>`
    + `<path d="M17 9 L18 12 L21 13 L18 14 L17 17 L16 14 L13 13 L16 12 Z M44 7 L45 10 L48 11 L45 12 L44 15 L43 12 L40 11 L43 10 Z" fill="#fff6b0"/>`

/** Lumps of coal, instead of a present. */
const coal = (): string =>
    `<path d="M6 60 L9 46 L19 41 L27 47 L26 60 Z" fill="#26262b"/>`
    + `<path d="M22 60 L25 43 L36 36 L47 42 L50 60 Z" fill="#2f2f35"/>`
    + `<path d="M40 60 L44 49 L53 47 L57 60 Z" fill="#232327"/>`
    + `<path d="M14 40 L22 34 L31 38 L29 46 L19 47 Z" fill="#34343b"/>`
    + `<path d="M11 47 L18 43 M27 44 L35 38 M45 51 L51 49 M17 37 L23 35" stroke="#6a6a75" stroke-width="1.4" stroke-linecap="round"/>`

/** A present as a complete SVG (viewBox PRESENT_W x PRESENT_H). */
export const presentSvg = (state: EPresentState, paper: number, restarts: number): string => {
    const i = ((paper % PAPERS) + PAPERS) % PAPERS
    const ribbon = RIBBON[i]
    let body = ''
    switch (state) {
        case EPresentState.Wrapped:
        case EPresentState.Fading:
        case EPresentState.Falling:
            body = wrapped(ribbon) + patches(restarts)
            break
        case EPresentState.Wrapping:
            body = wrapping(ribbon)
            break
        case EPresentState.Untied:
            body = untied(ribbon) + patches(restarts)
            break
        case EPresentState.Broken:
            body = broken(ribbon) + patches(restarts)
            break
        case EPresentState.Burst:
            body = burst(PAPER[i], ribbon) + patches(restarts)
            break
        case EPresentState.Empty:
            body = empty(ribbon)
            break
        case EPresentState.Opened:
            body = opened(ribbon)
            break
        case EPresentState.Coal:
            body = coal()
            break
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PRESENT_W} ${PRESENT_H}">${pattern(i)}${body}</svg>`
}

/** The paper of an owner: the same owner, the same paper. */
export const paperOf = (owner: string): number => {
    let h = 0
    for (let c = 0; c < owner.length; c++) h = (h * 31 + owner.charCodeAt(c)) | 0
    return Math.abs(h) % PAPERS
}
