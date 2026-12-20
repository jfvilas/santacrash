import { EReindeerPose } from '../SceneTypes'
import { n } from './SvgImage'

/*
    A reindeer, side view, facing right. The legs are computed (two segments per leg, angles per gallop frame),
    so the four frames of the flying gallop come out of the same drawing. Rudolph is the same reindeer with a red
    nose; the glow around it is painted by the scene, so that it can blink.
*/

export const REINDEER_W = 170
export const REINDEER_H = 140
export const REINDEER_FRAMES = 4
/** Where the reins tie to the harness, in SVG units. */
export const REINDEER_HARNESS = { x: 104, y: 66 }
/** The nose, flying and lying down. */
export const REINDEER_NOSE = { x: 157, y: 53 }
export const REINDEER_NOSE_DOWN = { x: 161, y: 118 }

const COAT = '#8a5a3b'
const COAT_DARK = '#5e3b26'
const COAT_LEG = '#7a4d31'
const BELLY = '#c99c72'
const MUZZLE = '#a8744f'
const FLUFF = '#efe2cc'
const ANTLER = '#dcc08f'
const ANTLER_DARK = '#a98d62'
const HOOF = '#2a1a10'
const HARNESS = '#b3122a'
const GOLD = '#f2c14e'
const INK = '#20140d'

const LEG = 24
/*
    Leg angles per frame, in degrees from straight down, positive = forward (to the right):
    [front upper, front lower, hind upper, hind lower]. Frame 0 is the stretched "flying" gallop, 2 the tucked one.
*/
const GALLOP: number[][] = [
    [70, 85, -60, -85],
    [50, 20, -20, -60],
    [35, -45, 35, -30],
    [55, 60, 10, -45],
]

const rad = (deg: number): number => deg * Math.PI / 180

const leg = (hx: number, hy: number, upper: number, lower: number, color: string): string => {
    const kx = hx + LEG * Math.sin(rad(upper))
    const ky = hy + LEG * Math.cos(rad(upper))
    const fx = kx + LEG * Math.sin(rad(lower))
    const fy = ky + LEG * Math.cos(rad(lower))
    return `<path d="M${n(hx)} ${n(hy)} L${n(kx)} ${n(ky)}" stroke="${color}" stroke-width="13" stroke-linecap="round"/>`
        + `<path d="M${n(kx)} ${n(ky)} L${n(fx)} ${n(fy)}" stroke="${color}" stroke-width="7.5" stroke-linecap="round"/>`
        + `<circle cx="${n(fx)}" cy="${n(fy)}" r="4.6" fill="${HOOF}"/>`
}

const antler = (bx: number, by: number, color: string, tilt: number): string =>
    `<g transform="rotate(${tilt} ${bx} ${by})"><path d="M${bx} ${by} C${bx - 3} ${by - 10} ${bx - 9} ${by - 18} ${bx - 20} ${by - 25}`
    + ` M${bx - 4} ${by - 10} L${bx + 4} ${by - 19} M${bx - 10} ${by - 18} L${bx - 8} ${by - 29} M${bx - 16} ${by - 22} L${bx - 27} ${by - 25}`
    + `" stroke="${color}" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`

const harness = (): string =>
    `<path d="M66 58 C71 70 73 82 71 94" stroke="${HARNESS}" stroke-width="5" fill="none" stroke-linecap="round"/>`
    + `<rect x="66.5" y="70" width="8" height="7" rx="1.5" fill="none" stroke="${GOLD}" stroke-width="2"/>`
    + `<path d="M106 60 C100 71 100 83 106 93" stroke="${HARNESS}" stroke-width="6" fill="none" stroke-linecap="round"/>`
    + `<circle cx="102.5" cy="70" r="3.3" fill="${GOLD}"/><circle cx="101.5" cy="78" r="3.3" fill="${GOLD}"/><circle cx="102.5" cy="86" r="3.3" fill="${GOLD}"/>`

const nose = (x: number, y: number, rudolph: boolean): string => rudolph
    ? `<circle cx="${x}" cy="${y}" r="5.2" fill="#e3192b"/><circle cx="${x - 1.6}" cy="${y - 1.8}" r="1.6" fill="#ffb3ad"/>`
    : `<circle cx="${x}" cy="${y}" r="4.2" fill="${INK}"/><circle cx="${x - 1.3}" cy="${y - 1.5}" r="1" fill="#6b5044"/>`

const galloping = (frame: number, rudolph: boolean): string => {
    const [fu, fl, hu, hl] = GALLOP[((frame % REINDEER_FRAMES) + REINDEER_FRAMES) % REINDEER_FRAMES]
    return leg(52, 84, hu - 14, hl - 10, COAT_DARK)
        + leg(98, 86, fu + 14, fl + 12, COAT_DARK)
        + `<ellipse cx="35" cy="67" rx="8" ry="5" fill="${FLUFF}" transform="rotate(-30 35 67)"/>`
        + `<ellipse cx="78" cy="76" rx="42" ry="20" fill="${COAT}"/>`
        + `<ellipse cx="80" cy="87" rx="30" ry="8" fill="${BELLY}"/>`
        + `<path d="M56 60 C70 56 88 56 102 60" stroke="${COAT_DARK}" stroke-width="2" fill="none" opacity="0.45"/>`
        + antler(126, 34, ANTLER_DARK, -8)
        + `<path d="M96 66 C104 56 112 50 122 42 L133 50 C124 58 116 70 110 84 Z" fill="${COAT}"/>`
        + `<ellipse cx="106" cy="76" rx="8" ry="12" fill="${FLUFF}"/>`
        + harness()
        + `<ellipse cx="134" cy="44" rx="13.5" ry="10.5" fill="${COAT}" transform="rotate(20 134 44)"/>`
        + `<ellipse cx="148" cy="51" rx="10" ry="7" fill="${MUZZLE}" transform="rotate(20 148 51)"/>`
        + `<path d="M126 42 C118 35 110 35 105 39 C111 44 119 46 126 45 Z" fill="${COAT_DARK}"/>`
        + antler(131, 35, ANTLER, 0)
        + `<circle cx="137" cy="40" r="2.5" fill="${INK}"/><circle cx="137.8" cy="39.2" r="0.8" fill="#fff"/>`
        + `<path d="M149 57 Q152 59 155 57.5" stroke="${INK}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`
        + nose(REINDEER_NOSE.x, REINDEER_NOSE.y, rudolph)
        + leg(56, 86, hu, hl, COAT_LEG)
        + leg(102, 88, fu, fl, COAT_LEG)
}

/** Lying in the snow after the crash: legs folded, head down, eyes crossed out. */
const down = (rudolph: boolean): string =>
    `<path d="M52 116 L30 124 M104 118 L126 125" stroke="${COAT_DARK}" stroke-width="8" stroke-linecap="round"/>`
    + `<ellipse cx="36" cy="102" rx="8" ry="5" fill="${FLUFF}" transform="rotate(-20 36 102)"/>`
    + `<ellipse cx="80" cy="108" rx="42" ry="17" fill="${COAT}"/>`
    + `<ellipse cx="82" cy="118" rx="30" ry="6" fill="${BELLY}"/>`
    + `<path d="M60 124 L38 128 M98 124 L120 129" stroke="${COAT_LEG}" stroke-width="8" stroke-linecap="round"/>`
    + `<circle cx="36" cy="128" r="4" fill="${HOOF}"/><circle cx="122" cy="129" r="4" fill="${HOOF}"/>`
    + antler(128, 102, ANTLER_DARK, -40)
    + `<path d="M104 100 C114 98 124 100 132 106 L130 118 C122 114 112 114 106 116 Z" fill="${COAT}"/>`
    + `<path d="M66 92 C71 102 73 112 71 122" stroke="${HARNESS}" stroke-width="5" fill="none" stroke-linecap="round"/>`
    + `<ellipse cx="139" cy="112" rx="13.5" ry="10" fill="${COAT}" transform="rotate(10 139 112)"/>`
    + `<ellipse cx="153" cy="117" rx="10" ry="6.5" fill="${MUZZLE}" transform="rotate(10 153 117)"/>`
    + `<path d="M131 109 C123 104 115 105 111 108 C117 112 124 113 131 112 Z" fill="${COAT_DARK}"/>`
    + antler(134, 104, ANTLER, -28)
    + `<path d="M138 104 l4 4 m0 -4 l-4 4" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`
    + nose(REINDEER_NOSE_DOWN.x, REINDEER_NOSE_DOWN.y, rudolph)

/** A reindeer as a complete SVG (viewBox REINDEER_W x REINDEER_H). */
export const reindeerSvg = (pose: EReindeerPose, frame: number, rudolph: boolean): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${REINDEER_W} ${REINDEER_H}">`
    + (pose === EReindeerPose.Down ? down(rudolph) : galloping(frame, rudolph))
    + `</svg>`
