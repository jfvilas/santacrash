import { n } from './SvgImage'

/*
    The sleigh, side view, facing right. It is drawn in TWO layers so that what rides in it sits INSIDE:

        sleighInteriorSvg   the inner wall, the cargo floor and the backrest   (behind)
        presents and Santa                                                      (painted by the scene)
        sleighSvg           the side panel, the trim and the runners           (in front)

    Cargo bay from x 26 to 166 with its rim at y 84 (presents stack on it); Santa's seat from 178 to 236, rim at 90.
*/

export const SLEIGH_W = 320
export const SLEIGH_H = 190
/** The cargo bay, in SVG units: presents stand on `floor`, between `left` and `right`. */
export const SLEIGH_CARGO = { left: 28, right: 164, floor: 92 }
/** Where Santa's sprite goes (its top-left corner), in sleigh units. */
export const SLEIGH_SEAT = { x: 152, y: -18 }
/** The back end, where smoke comes out. */
export const SLEIGH_TAIL = { x: 22, y: 120 }
/** Where the first wagon's hitch rope ties. */
export const SLEIGH_HITCH = { x: 20, y: 130 }
/** Centre of the plate on the side, where the scene writes the namespace. */
export const SLEIGH_LABEL = { x: 94, y: 114 }

const RED = '#c0152f'
const RED_DARK = '#7e0c1f'
const RED_INNER = '#5c0716'
const GOLD = '#e8b73e'
const GOLD_DARK = '#a87e1f'
const HOLLY = '#1f6b3a'

const PANEL = 'M20 84 L168 84 C172 84 175 89 180 90 L234 90 C250 90 260 78 265 60 C280 88 274 136 238 150 L30 150 C24 150 20 146 20 140 Z'

export const sleighInteriorSvg = (): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SLEIGH_W} ${SLEIGH_H}">`
    + `<path d="M24 86 L30 76 L164 76 L168 86 Z" fill="${RED_INNER}"/>`
    + `<path d="M166 90 L166 52 C166 42 174 38 184 40 L192 44 L192 92 Z" fill="${RED_DARK}"/>`
    + `<path d="M166 52 C166 42 174 38 184 40 L192 44" stroke="${GOLD}" stroke-width="4" fill="none" stroke-linecap="round"/>`
    + `<path d="M190 92 L194 82 L240 82 L236 92 Z" fill="${RED_INNER}"/>`
    + `</svg>`

const runner = (crashed: boolean): string => {
    const struts = (crashed ? [50, 118, 186] : [50, 118, 186, 232])
        .map(x => `<path d="M${x} 148 L${x + (crashed && x === 186 ? 8 : 0)} 170" stroke="${GOLD_DARK}" stroke-width="5" stroke-linecap="round"/>`).join('')
    const rail = crashed
        ? `<path d="M14 170 L190 170" stroke="${GOLD}" stroke-width="7" fill="none" stroke-linecap="round"/>`
            + `<path d="M204 176 L250 172 C272 170 284 160 286 146" stroke="${GOLD}" stroke-width="7" fill="none" stroke-linecap="round"/>`
        : `<path d="M14 170 L240 170 C280 170 298 152 294 128 C291 110 270 110 268 124 C266 136 280 140 286 132" stroke="${GOLD}" stroke-width="7" fill="none" stroke-linecap="round"/>`
    return struts + rail
}

/** A gold scroll on the side panel. */
const scroll = (x: number, y: number, flip: number): string =>
    `<path d="M${x} ${y} c${n(flip * 10)} -16 ${n(flip * 34)} -16 ${n(flip * 38)} 0 c${n(flip * 3)} 12 ${n(flip * -12)} 18 ${n(flip * -18)} 8" stroke="${GOLD}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`

export const sleighSvg = (crashed: boolean): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SLEIGH_W} ${SLEIGH_H}">`
    + runner(crashed)
    + `<path d="${PANEL}" fill="${RED}"/>`
    + `<path d="M24 138 L246 138 C240 144 236 148 230 150 L30 150 C24 150 22 146 24 138 Z" fill="${RED_DARK}" opacity="0.55"/>`
    + `<path d="M20 84 L168 84 C172 84 175 89 180 90 L234 90 C250 90 260 78 265 60" stroke="${GOLD}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M265 60 C268 42 286 34 294 46 C300 56 288 64 282 56" stroke="${GOLD}" stroke-width="5" fill="none" stroke-linecap="round"/>`
    + `<rect x="26" y="96" width="136" height="36" rx="6" fill="none" stroke="${GOLD}" stroke-width="2" opacity="0.7"/>`
    + scroll(52, 120, 1) + scroll(136, 120, -1)
    + `<circle cx="94" cy="112" r="6" fill="${GOLD}"/><circle cx="94" cy="112" r="2.5" fill="${RED}"/>`
    + `<ellipse cx="238" cy="112" rx="9" ry="4.5" fill="${HOLLY}" transform="rotate(-30 238 112)"/>`
    + `<ellipse cx="252" cy="110" rx="9" ry="4.5" fill="${HOLLY}" transform="rotate(25 252 110)"/>`
    + `<circle cx="244" cy="114" r="3.4" fill="#e3192b"/><circle cx="249" cy="117" r="3.4" fill="#e3192b"/><circle cx="242" cy="119" r="3.4" fill="#e3192b"/>`
    + (crashed
        ? `<path d="M118 92 L126 106 L119 116 L130 134 M200 92 L196 104 L206 112" stroke="${RED_INNER}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>`
        : '')
    + `</svg>`
