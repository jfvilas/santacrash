import { ESantaPose } from '../SceneTypes'
import { n } from './SvgImage'

/*
    Santa, seated, seen from his right side and facing right (the way the sleigh flies). Only the upper body is
    drawn with care: from the belt down he is hidden by the side panel of the sleigh, which is drawn after him.
    Original drawing, made of plain shapes.
*/

export const SANTA_W = 120
export const SANTA_H = 140
/** Where the hand holding the reins is, in SVG units. */
export const SANTA_HAND = { x: 104, y: 97 }
/** Centre of the head, where the dizzy stars circle. */
export const SANTA_HEAD = { x: 64, y: 40 }

const RED = '#c8102e'
const RED_DARK = '#8f0b21'
const FUR = '#f7f4ef'
const FUR_SHADE = '#d8d3cc'
const SKIN = '#f6c7a1'
const MITT = '#2f6b3c'
const INK = '#2b1b14'

const arm = (d: string, color: string): string =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"/>`

const hand = (x: number, y: number, cuffX: number, cuffY: number): string =>
    `<circle cx="${n(cuffX)}" cy="${n(cuffY)}" r="7.5" fill="${FUR}"/><circle cx="${n(x)}" cy="${n(y)}" r="7.5" fill="${MITT}"/>`

/** The face, beard and expression; dir 1 looks forward (right), -1 looks back. */
const head = (dir: number, pose: ESantaPose): string => {
    const cx = 64
    const X = (dx: number): string => n(cx + dir * dx)
    let eyes = `<ellipse cx="${X(3)}" cy="45" rx="2.2" ry="2.9" fill="${INK}"/><ellipse cx="${X(11)}" cy="45" rx="2.2" ry="2.9" fill="${INK}"/>`
        + `<circle cx="${X(3.7)}" cy="44" r="0.8" fill="#fff"/><circle cx="${X(11.7)}" cy="44" r="0.8" fill="#fff"/>`
    let brows = `<path d="M${X(-1)} 40 Q${X(3)} 37 ${X(6)} 39 M${X(8)} 39 Q${X(11)} 37 ${X(15)} 40" stroke="${FUR}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
    let mouth = ''
    switch (pose) {
        case ESantaPose.Happy:
            mouth = `<ellipse cx="${X(10)}" cy="69" rx="4.5" ry="3.6" fill="#7a1d1d"/>`
            eyes = `<path d="M${X(0.5)} 45 Q${X(3)} 42 ${X(5.5)} 45 M${X(8.5)} 45 Q${X(11)} 42 ${X(13.5)} 45" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`
            break
        case ESantaPose.LookBack:
            mouth = `<path d="M${X(6)} 69 Q${X(10)} 67 ${X(14)} 69" stroke="#7a1d1d" stroke-width="2" fill="none" stroke-linecap="round"/>`
            brows = `<path d="M${X(-1)} 38 Q${X(3)} 39 ${X(6)} 37 M${X(8)} 37 Q${X(11)} 39 ${X(15)} 38" stroke="${FUR}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
            break
        case ESantaPose.Scared:
            eyes = `<circle cx="${X(3)}" cy="45" r="4" fill="#fff" stroke="${INK}" stroke-width="0.8"/><circle cx="${X(11.5)}" cy="45" r="4" fill="#fff" stroke="${INK}" stroke-width="0.8"/>`
                + `<circle cx="${X(4)}" cy="45" r="1.6" fill="${INK}"/><circle cx="${X(12.5)}" cy="45" r="1.6" fill="${INK}"/>`
            brows = `<path d="M${X(-2)} 37 Q${X(3)} 33 ${X(7)} 36 M${X(8)} 36 Q${X(12)} 33 ${X(16)} 37" stroke="${FUR}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
            mouth = `<ellipse cx="${X(10)}" cy="71" rx="4" ry="6" fill="#7a1d1d"/>`
            break
        case ESantaPose.Dazed: {
            const spiral = (x: string): string => `<path d="M${x} 45 m-0.5 0 a1 1 0 1 1 1.5 1 a2.2 2.2 0 1 1 -3 -2.6 a3.2 3.2 0 1 1 4.6 3.8" stroke="${INK}" stroke-width="1.2" fill="none"/>`
            eyes = spiral(X(3)) + spiral(X(11.5))
            mouth = `<path d="M${X(4)} 70 q2 -2 4 0 t4 0 t4 0" stroke="#7a1d1d" stroke-width="2" fill="none" stroke-linecap="round"/>`
            break
        }
    }
    return `<circle cx="${X(-14)}" cy="51" r="4.5" fill="${SKIN}"/>`
        + `<circle cx="${cx}" cy="51" r="17" fill="${SKIN}"/>`
        + `<circle cx="${X(7)}" cy="56" r="4.2" fill="#f19a9a" opacity="0.75"/>`
        + `<path d="M${X(-18)} 48 C${X(-23)} 72 ${X(-8)} 95 ${X(5)} 104 C${X(18)} 95 ${X(26)} 72 ${X(21)} 48 C${X(14)} 60 ${X(-11)} 60 ${X(-18)} 48 Z" fill="${FUR}" stroke="${FUR_SHADE}" stroke-width="1"/>`
        + `<path d="M${X(-10)} 66 C${X(-6)} 80 ${X(0)} 90 ${X(5)} 96 M${X(16)} 66 C${X(14)} 78 ${X(10)} 88 ${X(6)} 95" stroke="${FUR_SHADE}" stroke-width="1" fill="none"/>`
        + mouth
        + `<ellipse cx="${X(6)}" cy="61" rx="8" ry="4.6" fill="${FUR}" stroke="${FUR_SHADE}" stroke-width="0.8" transform="rotate(${n(-dir * 14)} ${X(6)} 61)"/>`
        + `<ellipse cx="${X(16)}" cy="61" rx="7" ry="4.2" fill="${FUR}" stroke="${FUR_SHADE}" stroke-width="0.8" transform="rotate(${n(dir * 14)} ${X(16)} 61)"/>`
        + `<circle cx="${X(15)}" cy="53.5" r="4.6" fill="#e98f78"/>`
        + eyes + brows
}

/** The hat, blown back by the flight; its tail always trails to the left. */
const hat = (transform: string): string =>
    `<g transform="${transform}">`
    + `<path d="M58 22 C46 10 28 8 14 20 C26 17 40 21 50 31 Z" fill="${RED}"/>`
    + `<path d="M45 38 C44 20 56 8 70 8 C82 8 88 18 86 34 Z" fill="${RED}"/>`
    + `<path d="M52 30 C56 18 64 12 72 11" stroke="${RED_DARK}" stroke-width="2" fill="none" opacity="0.6"/>`
    + `<circle cx="13" cy="21" r="7.5" fill="${FUR}" stroke="${FUR_SHADE}" stroke-width="1"/>`
    + `<rect x="40" y="29" width="50" height="12" rx="6" fill="${FUR}" stroke="${FUR_SHADE}" stroke-width="1" transform="rotate(-5 65 35)"/>`
    + `</g>`

const torso = (): string =>
    `<path d="M26 140 C24 110 30 82 44 73 L80 73 C94 82 98 110 96 140 Z" fill="${RED}"/>`
    + `<path d="M30 120 C30 100 34 86 42 78" stroke="${RED_DARK}" stroke-width="3" fill="none" opacity="0.5"/>`
    + `<rect x="66" y="78" width="10" height="62" rx="5" fill="${FUR}"/>`
    + `<rect x="27" y="113" width="70" height="10" fill="#1b1b1b"/>`
    + `<rect x="63" y="110.5" width="15" height="15" rx="2" fill="none" stroke="#f2c14e" stroke-width="3"/>`

/** Santa in a pose, as a complete SVG (viewBox SANTA_W x SANTA_H). */
export const santaSvg = (pose: ESantaPose): string => {
    let back = ''
    let front = ''
    let dir = 1
    let hatTransform = ''
    let headTransform = ''
    switch (pose) {
        case ESantaPose.Happy:
            back = arm('M54 86 C70 93 88 97 101 97', RED_DARK) + hand(SANTA_HAND.x, SANTA_HAND.y, 96, 97)
            front = arm('M78 82 C90 70 98 54 100 40', RED) + hand(101, 28, 100, 37)
            break
        case ESantaPose.LookBack:
            dir = -1
            back = arm('M54 86 C70 93 88 97 101 97', RED_DARK) + hand(SANTA_HAND.x, SANTA_HAND.y, 96, 97)
            front = arm('M80 86 C90 94 96 98 100 100', RED) + hand(107, 101, 101, 100)
            break
        case ESantaPose.Scared:
            back = arm('M48 82 C40 66 36 50 36 36', RED_DARK) + hand(35, 24, 36, 33)
            front = arm('M80 82 C92 66 98 48 102 34', RED) + hand(104, 22, 103, 31)
            hatTransform = 'translate(2 -9) rotate(-8 65 30)'
            break
        case ESantaPose.Dazed:
            front = arm('M80 86 C86 96 90 106 92 118', RED)
            headTransform = 'rotate(10 64 60)'
            hatTransform = 'translate(-14 12) rotate(-38 65 30)'
            break
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SANTA_W} ${SANTA_H}">`
        + back
        + torso()
        + `<g transform="${headTransform}">${head(dir, pose)}${hat(hatTransform)}</g>`
        + front
        + `</svg>`
}
