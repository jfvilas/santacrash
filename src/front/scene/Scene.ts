import { Background, WORLD_SPEED, hash } from './Background'
import { EReindeerPose, ESantaPose, ESleighMood, IPresentHit, ISack, ISceneOptions, ISceneState, ISmokePuff } from './SceneTypes'
import { EPresentState, IPresent } from '../../common/SantacrashTypes'
import { clearSvgImages, svgImage } from './art/SvgImage'
import { isCrashed } from '../Presents'
import { SLEIGH_CARGO, SLEIGH_H, SLEIGH_HITCH, SLEIGH_LABEL, SLEIGH_SEAT, SLEIGH_TAIL, SLEIGH_W, sleighInteriorSvg, sleighSvg } from './art/Sleigh'
import { PRESENT_H, PRESENT_W, paperOf, presentSvg } from './art/Present'
import {
    ELF_H, ELF_W, SACK_H, SACK_W, WAGON_CARGO, WAGON_H, WAGON_HITCH_BACK, WAGON_HITCH_FRONT, WAGON_LABEL, WAGON_RUNNERS, WAGON_W,
    elfSvg, sackSvg, wagonInteriorSvg, wagonSvg
} from './art/Cargo'
import { SANTA_H, SANTA_HAND, SANTA_HEAD, SANTA_W, santaSvg } from './art/Santa'
import { REINDEER_FRAMES, REINDEER_H, REINDEER_HARNESS, REINDEER_NOSE, REINDEER_NOSE_DOWN, REINDEER_W, reindeerSvg } from './art/Reindeer'

/*
    The whole scene on one canvas (PLAN §2): the night, the sleigh with Santa, the reindeer team and the snow.
    Plain TypeScript, no React: the tab hands it a canvas and the state, and it runs its own animation loop.

    The team: two pairs and Rudolph in front, alone. The far reindeer of each pair is drawn first, darker and a
    bit higher, which gives depth without a second drawing.
*/

/** PRD §5.2: the sleigh's mood from the share of healthy pods. */
export const moodOf = (health: number): ESleighMood =>
    health >= 0.95 ? ESleighMood.Flying
        : health >= 0.8 ? ESleighMood.Worried
            : health >= 0.5 ? ESleighMood.Smoking
                : ESleighMood.Crashed

const SANTA_POSE: Record<ESleighMood, ESantaPose> = {
    [ESleighMood.Flying]: ESantaPose.Happy,
    [ESleighMood.Worried]: ESantaPose.LookBack,
    [ESleighMood.Smoking]: ESantaPose.Scared,
    [ESleighMood.Crashed]: ESantaPose.Dazed,
}

/** Height of the runners (fraction of the canvas height) while flying; the worse, the lower. */
const ALTITUDE: Record<ESleighMood, number> = {
    [ESleighMood.Flying]: 0.56,
    [ESleighMood.Worried]: 0.64,
    [ESleighMood.Smoking]: 0.73,
    [ESleighMood.Crashed]: 0.86,
}

/** Nose-down pitch, in degrees. */
const PITCH: Record<ESleighMood, number> = {
    [ESleighMood.Flying]: -2,
    [ESleighMood.Worried]: 0,
    [ESleighMood.Smoking]: 5,
    [ESleighMood.Crashed]: 6,
}

/** Team layout, in sleigh units: distance from the sleigh to the first row, and between rows. */
const TEAM_GAP = 26
const ROW = 150
const ROWS = 3
const TEAM_LENGTH = SLEIGH_W + TEAM_GAP + ROWS * ROW
const REINDEER_SCALE = 0.85

/** Presents: fixed width in sleigh units (D6), piled in at most PILE_ROWS rows while they fit (D7 as adjusted). */
const PRESENT_SIZE = 34
const PILE_ROWS = 3
/** A wagon and the gap to the next one, in sleigh units (D13). */
const WAGON_STEP = WAGON_W + 34
/** The scene never shrinks below this (fraction of the height for the sleigh): past it, calm namespaces merge. */
const MIN_SLEIGH_HEIGHT = 0.11

/** States that are "fine": grouped on the label when they do not fit. Every other one is always drawn. */
const PLAIN = new Set<EPresentState>([EPresentState.Wrapped, EPresentState.Opened])

/** How many presents fit in a cargo bay of this width (in sleigh units). */
const capacity = (bayWidth: number): number => {
    const cols = Math.floor(bayWidth / PRESENT_SIZE)
    let fits = 0
    for (let row = 0; row < PILE_ROWS; row++) fits += Math.max(0, cols - row)
    return fits
}

const fillSack = (namespace: string, presents: IPresent[], fits: number): ISack => {
    const priority = presents.filter(p => !PLAIN.has(p.state))
    const plain = presents.filter(p => PLAIN.has(p.state))
    const room = Math.min(plain.length, Math.max(0, fits - priority.length))
    // The plain ones first: the pile is filled bottom-up, so the broken ones end up on top, in sight.
    return { namespace, shown: [...plain.slice(0, room), ...priority], grouped: plain.length - room }
}

/**
 * One sack per namespace (D8), in name order; the first rides in the sleigh, the rest in wagons (D13). When there
 * are more namespaces than `maxSacks`, the ones with no broken pod merge into a single '+N namespaces' sack;
 * a namespace with a broken pod always keeps its own.
 */
export const buildSacks = (presents: IPresent[], maxSacks: number): ISack[] => {
    const byNamespace = new Map<string, IPresent[]>()
    for (const p of [...presents].sort(byOwner)) {
        const list = byNamespace.get(p.namespace)
        if (list) list.push(p)
        else byNamespace.set(p.namespace, [p])
    }
    const podsOf = (ns: string): IPresent[] => byNamespace.get(ns) ?? []
    let names = [...byNamespace.keys()].sort()
    let merged: string[] = []
    if (names.length > maxSacks) {
        const troubled = names.filter(ns => podsOf(ns).some(p => !PLAIN.has(p.state)))
        const calm = names.filter(ns => !troubled.includes(ns))
        const room = Math.max(0, maxSacks - 1 - troubled.length)
        const keep = new Set([...troubled, ...calm.slice(0, room)])
        merged = calm.slice(room)
        names = names.filter(ns => keep.has(ns))
    }
    const sacks = names.map((ns, i) => fillSack(ns, podsOf(ns), capacity(i === 0 ? SLEIGH_CARGO.right - SLEIGH_CARGO.left : WAGON_CARGO.right - WAGON_CARGO.left)))
    if (merged.length) {
        const fits = capacity(sacks.length === 0 ? SLEIGH_CARGO.right - SLEIGH_CARGO.left : WAGON_CARGO.right - WAGON_CARGO.left)
        sacks.push(fillSack(`+${merged.length} namespaces`, merged.flatMap(podsOf), fits))
    }
    return sacks
}

/** A stable phase in [0, 1) for a pod, so that its animations do not all go in step. */
const phaseOf = (name: string): number => {
    let h = 7
    for (let i = 0; i < name.length; i++) h = (h * 33 + name.charCodeAt(i)) | 0
    return (Math.abs(h) % 1000) / 1000
}

/** CrashLoopBackOff, in a loop: wobble on the pile, fall, lie smashed in the snow, fly back up (seconds). */
const FALL_LOOP = 4.4
const FALL_WOBBLE = 0.35
const FALL_LAND = 1.05
const FALL_RISE = 3.4

/** Transitions (PLAN §3.4), in seconds: the pop of a new present, the fade of one that went away. */
const POP_LIFE = 0.4
const GHOST_LIFE = 1

const keyOf = (present: IPresent): string => `${present.namespace}/${present.name}`

/** Within a sack the presents go by owner (D8: piles by controller), then by name. */
const byOwner = (a: IPresent, b: IPresent): number => a.owner.localeCompare(b.owner) || a.name.localeCompare(b.name)

export class Scene {
    private ctx: CanvasRenderingContext2D
    private background = new Background()
    private state: ISceneState = { health: 1, failing: 0, presents: [] }
    private options: ISceneOptions = { snow: true, motion: true }
    private w = 0
    private h = 0
    private dpr = 1
    private running = false
    private frame = 0
    private t0 = 0
    private last = 0
    private scroll = 0
    private altitude = ALTITUDE[ESleighMood.Flying]
    private frozen: number | undefined = undefined
    private missing = false
    private retry = 0
    private art = new Map<string, string>()
    /** The boxes of the presents in the last frame, in paint order. */
    private hits: IPresentHit[] = []
    /** Scene time (s) a present arrived, or went away: its pop, or its fade. */
    private since = new Map<string, number>()
    /** Presents that went away, still fading out, painted as Fading. */
    private ghosts = new Map<string, IPresent>()
    /** Scene time of the frame being painted. */
    private clock = 0
    /** The "!" badges of the crashed presents in this frame, painted last. */
    private badges: (() => void)[] = []

    constructor(private canvas: HTMLCanvasElement) {
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas 2D is not available')
        this.ctx = ctx
    }

    resize(width: number, height: number, dpr: number): void {
        this.w = Math.max(1, width)
        this.h = Math.max(1, height)
        this.dpr = dpr
        this.canvas.width = Math.round(this.w * dpr)
        this.canvas.height = Math.round(this.h * dpr)
        this.canvas.style.width = `${this.w}px`
        this.canvas.style.height = `${this.h}px`
        this.background.resize(this.w, this.h)
        clearSvgImages()
        this.requestDraw()
    }

    setState(state: ISceneState): void {
        // Transitions only on a live, moving scene: a still one or a frozen frame shows the state as it is.
        if (this.running && this.options.motion && this.frozen === undefined) {
            const now = (performance.now() - this.t0) / 1000
            const before = new Map(this.state.presents.map(p => [keyOf(p), p]))
            const after = new Set(state.presents.map(keyOf))
            for (const key of after) {
                if (this.ghosts.delete(key)) this.since.delete(key)
                else if (!before.has(key)) this.since.set(key, now)
            }
            for (const [key, present] of before) {
                if (after.has(key)) continue
                this.ghosts.set(key, { ...present, state: EPresentState.Fading })
                this.since.set(key, now)
            }
        }
        this.state = state
        this.requestDraw()
    }

    setOptions(options: ISceneOptions): void {
        this.options = options
        if (!options.motion) {
            this.ghosts.clear()
            this.since.clear()
        }
        if (options.motion && this.running && !this.frame) this.loop()
        this.requestDraw()
    }

    start(): void {
        if (this.running) return
        this.running = true
        this.t0 = performance.now()
        this.last = this.t0
        document.addEventListener('visibilitychange', this.onVisibility)
        this.loop()
    }

    stop(): void {
        this.running = false
        document.removeEventListener('visibilitychange', this.onVisibility)
        if (this.frame) cancelAnimationFrame(this.frame)
        this.frame = 0
        if (this.retry) window.clearTimeout(this.retry)
        this.retry = 0
    }

    /** Paints the scene exactly as it is at `timeMs`, with no transition: for screenshots and tests. */
    renderAt(timeMs: number): void {
        this.frozen = timeMs / 1000
        this.requestDraw()
    }

    private onVisibility = (): void => {
        if (!document.hidden && this.running && !this.frame) {
            this.last = performance.now()
            this.loop()
        }
    }

    private loop = (): void => {
        this.frame = 0
        if (!this.running || !this.options.motion || document.hidden || this.frozen !== undefined) {
            this.requestDraw()
            return
        }
        const now = performance.now()
        const dt = Math.min(0.1, (now - this.last) / 1000)
        this.last = now
        const mood = moodOf(this.state.health)
        this.scroll += dt * this.speed(mood)
        this.altitude += (ALTITUDE[mood] - this.altitude) * Math.min(1, dt * 1.6)
        this.draw((now - this.t0) / 1000)
        this.frame = requestAnimationFrame(this.loop)
    }

    /** One frame when the loop is not running (still scene, hidden tab, frozen time), and again until the art has decoded. */
    private requestDraw(): void {
        if (this.frame || this.retry) return
        if (this.frozen !== undefined) {
            const mood = moodOf(this.state.health)
            this.scroll = this.frozen * this.speed(mood)
            this.altitude = ALTITUDE[mood]
            this.draw(this.frozen)
        }
        else {
            this.altitude = ALTITUDE[moodOf(this.state.health)]
            this.draw(this.options.motion ? (performance.now() - this.t0) / 1000 : 0)
        }
        if (this.missing) this.retry = window.setTimeout(() => { this.retry = 0; this.requestDraw() }, 60)
    }

    private speed(mood: ESleighMood): number {
        const u = this.h / 900
        return mood === ESleighMood.Crashed ? 0 : WORLD_SPEED * u * (mood === ESleighMood.Smoking ? 0.75 : 1)
    }

    private svg(key: string, make: () => string): string {
        let svg = this.art.get(key)
        if (!svg) {
            svg = make()
            this.art.set(key, svg)
        }
        return svg
    }

    private sprite(svg: string, vbW: number, vbH: number, x: number, y: number, scale: number): void {
        const image = svgImage(svg, vbW * scale * this.dpr, vbH * scale * this.dpr)
        if (!image) {
            this.missing = true
            return
        }
        this.ctx.drawImage(image, x, y, vbW * scale, vbH * scale)
    }

    private draw(t: number): void {
        const { ctx, w, h } = this
        this.missing = false
        this.hits = []
        this.badges = []
        this.clock = t
        for (const [key, at] of this.since) {
            const ghost = this.ghosts.has(key)
            if (t - at > (ghost ? GHOST_LIFE : POP_LIFE)) {
                this.ghosts.delete(key)
                this.since.delete(key)
            }
        }
        const presents = this.ghosts.size ? [...this.state.presents, ...this.ghosts.values()] : this.state.presents
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
        const mood = moodOf(this.state.health)
        const crashed = mood === ESleighMood.Crashed
        const motion = this.options.motion
        const u = h / 900

        this.background.drawBack(ctx, t, this.scroll)

        // The train: the team, the sleigh and a wagon per extra sack, shrunk to fit (D13).
        const minScale = h * MIN_SLEIGH_HEIGHT / SLEIGH_H
        const maxWagons = Math.max(0, Math.floor((w * 0.94 / minScale - TEAM_LENGTH) / WAGON_STEP))
        const sacks = buildSacks(presents, 1 + maxWagons)
        const wagons = Math.max(0, sacks.length - 1)
        const trainUnits = TEAM_LENGTH + wagons * WAGON_STEP
        const s = Math.min(w * (wagons ? 0.94 : 0.7) / trainUnits, h * 0.3 / SLEIGH_H)
        const rs = s * REINDEER_SCALE
        const left = (w - trainUnits * s) / 2 + wagons * WAGON_STEP * s - (wagons ? 0 : w * 0.02)
        const bob = crashed || !motion ? 0 : Math.sin(t * 2.2) * 7 * u
        const ground = this.background.groundAt(left + SLEIGH_W * s * 0.5, this.scroll)
        const runners = crashed ? ground + 20 * s : this.altitude * h
        const top = runners - 170 * s + bob

        const pivotX = left + SLEIGH_W * s * 0.5
        const pivotY = top + SLEIGH_H * s * 0.6
        const wagonAt = (k: number): { x: number; y: number } => {
            const x = left - k * WAGON_STEP * s
            if (crashed) return { x, y: this.background.groundAt(x + WAGON_W * s / 2, this.scroll) + 16 * s - WAGON_RUNNERS * s }
            const lag = motion ? Math.sin(t * 2.2 - k * 0.7) * 7 * u : 0
            return { x, y: runners - WAGON_RUNNERS * s + lag }
        }

        // The smoke trails behind the last vehicle, under everything else.
        if (mood === ESleighMood.Smoking || crashed) {
            if (wagons) {
                const last = wagonAt(wagons)
                this.smoke(t, last.x + WAGON_HITCH_BACK.x * s, last.y + WAGON_HITCH_BACK.y * s, crashed, u)
            }
            else this.smoke(t, left + SLEIGH_TAIL.x * s, top + SLEIGH_TAIL.y * s, crashed, u)
        }
        const falling: (() => void)[] = []

        ctx.save()
        if (!crashed) {
            ctx.translate(pivotX, pivotY)
            ctx.rotate(PITCH[mood] * Math.PI / 180)
            ctx.translate(-pivotX, -pivotY)
        }

        const hand = { x: left + (SLEIGH_SEAT.x + SANTA_HAND.x) * s, y: top + (SLEIGH_SEAT.y + SANTA_HAND.y) * s }
        // Far reindeer, with their reins.
        this.team(true, t, left, top, s, rs, ground, crashed, motion, (x, y, scale, frame, rudolph) => {
            ctx.save()
            ctx.filter = 'brightness(0.68) saturate(0.85)'
            this.reindeer(x, y, scale, frame, rudolph, crashed)
            ctx.restore()
            if (!crashed) this.rein(hand.x, hand.y, x + REINDEER_HARNESS.x * scale, y + REINDEER_HARNESS.y * scale, s, true)
        })

        // The wagons, from the last one forward, each tied to the one in front.
        for (let k = wagons; k >= 1; k--) {
            const wagon = wagonAt(k)
            const ahead = k === 1
                ? { x: left + SLEIGH_HITCH.x * s, y: top + SLEIGH_HITCH.y * s }
                : { x: wagonAt(k - 1).x + WAGON_HITCH_BACK.x * s, y: wagonAt(k - 1).y + WAGON_HITCH_BACK.y * s }
            if (!crashed) this.rein(wagon.x + WAGON_HITCH_FRONT.x * s, wagon.y + WAGON_HITCH_FRONT.y * s, ahead.x, ahead.y, s * 0.6, false)
            this.vehicle(k, sacks[k], wagon.x, wagon.y, s, t, mood, falling)
            if (crashed) this.drift(wagon.x + WAGON_W * s / 2, wagon.y + (WAGON_RUNNERS + 14) * s, 120 * s, 24 * s)
        }

        // The sleigh, with Santa and the first sack inside.
        this.vehicle(0, sacks[0], left, top, s, t, mood, falling)
        if (crashed) {
            // The nose of the sleigh dug into a snow drift.
            this.drift(left + 160 * s, ground + 30 * s, 200 * s, 34 * s)
            this.drift(left + 268 * s, ground + 6 * s, 74 * s, 30 * s)
        }

        // Near reindeer.
        this.team(false, t, left, top, s, rs, ground, crashed, motion, (x, y, scale, frame, rudolph) => {
            if (!crashed) this.rein(hand.x, hand.y, x + REINDEER_HARNESS.x * scale, y + REINDEER_HARNESS.y * scale, s, false)
            this.reindeer(x, y, scale, frame, rudolph, crashed)
            if (rudolph) this.noseGlow(t, x, y, scale, crashed)
        })

        if (mood === ESleighMood.Flying && motion) this.hoHoHo(t, left + (SLEIGH_SEAT.x + 112) * s, top + (SLEIGH_SEAT.y - 6) * s, s)
        ctx.restore()

        // The presents in CrashLoopBackOff, off the sleigh: in screen coordinates, they land on the snow.
        for (const draw of falling) draw()
        // The "!" over every crashed present, on top of everything (the halo went behind each one).
        for (const draw of this.badges) draw()

        if (this.options.snow) this.background.drawSnow(ctx, motion ? t : 0, this.scroll * 0.9)
    }

    /**
     * The sleigh (index 0, with Santa) or a wagon, with its sack, its pile of presents, the elf and the label.
     * The presents in CrashLoopBackOff are not painted here: their spot on the pile goes to `falling`.
     */
    private vehicle(index: number, sack: ISack | undefined, x: number, y: number, s: number, t: number, mood: ESleighMood, falling: (() => void)[]): void {
        const { ctx } = this
        const sleigh = index === 0
        const crashed = mood === ESleighMood.Crashed
        const vbW = sleigh ? SLEIGH_W : WAGON_W
        const vbH = sleigh ? SLEIGH_H : WAGON_H
        const bay = sleigh ? SLEIGH_CARGO : WAGON_CARGO
        ctx.save()
        if (crashed) {
            const angle = sleigh ? PITCH[ESleighMood.Crashed] : (hash(index, 61) - 0.35) * 16
            const cx = x + vbW * s / 2
            const cy = y + vbH * s * 0.6
            ctx.translate(cx, cy)
            ctx.rotate(angle * Math.PI / 180)
            ctx.translate(-cx, -cy)
        }
        this.sprite(this.svg(sleigh ? 'interior' : 'wagon-interior', sleigh ? sleighInteriorSvg : wagonInteriorSvg), vbW, vbH, x, y, s)
        if (sack) {
            const bayLeft = x + bay.left * s
            const bayWidth = (bay.right - bay.left) * s
            const floor = y + bay.floor * s
            const sackScale = bayWidth * 0.62 / SACK_W
            this.sprite(this.svg('sack', sackSvg), SACK_W, SACK_H, bayLeft + bayWidth * 0.19, floor - SACK_H * sackScale * 0.96, sackScale)
            this.pile(sack, bayLeft, bayLeft + bayWidth, floor, s, t, falling)
        }
        if (sleigh) {
            const pose = SANTA_POSE[mood]
            this.sprite(this.svg(`santa-${pose}`, () => santaSvg(pose)), SANTA_W, SANTA_H, x + SLEIGH_SEAT.x * s, y + SLEIGH_SEAT.y * s, s)
        }
        this.sprite(this.svg(`${sleigh ? 'sleigh' : 'wagon'}-${crashed}`, () => sleigh ? sleighSvg(crashed) : wagonSvg(crashed)), vbW, vbH, x, y, s)
        if (sack) {
            const plate = sleigh ? SLEIGH_LABEL : WAGON_LABEL
            this.label(sack, x + plate.x * s, y + plate.y * s, s)
        }
        if (sleigh && crashed) this.dizzy(t, x + (SLEIGH_SEAT.x + SANTA_HEAD.x) * s, y + (SLEIGH_SEAT.y + SANTA_HEAD.y - 34) * s, s)
        ctx.restore()
    }

    /** The presents of a sack piled in the bay, bottom-up, each row one shorter; the elf beside them if one is being wrapped. */
    private pile(sack: ISack, bayLeft: number, bayRight: number, floor: number, s: number, t: number, falling: (() => void)[]): void {
        const size = PRESENT_SIZE * s
        const height = size * PRESENT_H / PRESENT_W
        // + 1e-6: bay and present are scaled by the same s, and 136·s / 34·s must stay 4, not 3.9999.
        const cols = Math.max(1, Math.floor((bayRight - bayLeft) / size + 1e-6))
        let k = 0
        for (let row = 0; k < sack.shown.length; row++) {
            // More broken presents than room: the extra rows keep the width of the last one, not a tower.
            const slots = Math.max(1, cols - Math.min(row, PILE_ROWS - 1))
            const count = Math.min(slots, sack.shown.length - k)
            const start = bayLeft + ((bayRight - bayLeft) - count * size) / 2
            const py = floor - height * (0.92 + row * 0.86)
            for (let j = 0; j < count; j++, k++) {
                const present = sack.shown[k]
                const px = start + j * size
                if (present.state === EPresentState.Falling) {
                    const at = this.ctx.getTransform().transformPoint(new DOMPoint(px, py))
                    falling.push(() => this.fallingPresent(present, at.x / this.dpr, at.y / this.dpr, size, t))
                }
                else this.present(present, px, py, size, t)
            }
        }
        if (sack.shown.some(p => p.state === EPresentState.Wrapping)) {
            const e = height * 1.5 / ELF_H
            const hop = this.options.motion ? Math.abs(Math.sin(t * 5)) * 3 * s : 0
            this.sprite(this.svg('elf', elfSvg), ELF_W, ELF_H, bayRight - ELF_W * e * 0.55, floor - ELF_H * e * 0.92 - hop, e)
        }
    }

    /** A present, with the small life of its state: Terminating fades, untied ribbons and empty boxes wobble. */
    private present(present: IPresent, x: number, y: number, size: number, t: number): void {
        const phase = phaseOf(present.name) * Math.PI * 2
        const motion = this.options.motion
        let rotation = 0
        let alpha = 1
        switch (present.state) {
            case EPresentState.Fading:
                alpha = motion ? 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.5 + phase)) : 0.45
                break
            case EPresentState.Untied:
                rotation = motion ? Math.sin(t * 7 + phase) * 0.06 : 0
                break
            case EPresentState.Empty:
            case EPresentState.Burst:
                rotation = motion ? Math.sin(t * 3 + phase) * 0.05 : 0
                break
        }
        // The transitions (PLAN §3.4): a new present pops in, one that went away fades out.
        const key = keyOf(present)
        const since = this.since.get(key)
        let grow = 1
        if (since !== undefined) {
            const age = this.clock - since
            if (this.ghosts.has(key)) alpha *= Math.max(0, 1 - age / GHOST_LIFE)
            else if (age < POP_LIFE) {
                const k = Math.max(0, age / POP_LIFE)
                grow = k < 0.6 ? k / 0.6 * 1.18 : 1.18 - (k - 0.6) / 0.4 * 0.18
            }
            else this.since.delete(key)
        }
        const height = size * PRESENT_H / PRESENT_W
        if (isCrashed(present.state) && !this.ghosts.has(key)) this.emphasis(present, x, y, size, height, t)
        if (grow > 0) {
            this.ctx.save()
            this.ctx.translate(x + size / 2, y + height)
            this.ctx.scale(grow, grow)
            this.drawPresent(present.state, paperOf(present.owner || present.name), present.restarts, -size / 2, -height, size, rotation, alpha)
            this.ctx.restore()
        }
        if (!this.ghosts.has(key)) this.hit(present, x, y, size, height)
    }

    /**
     * A crashed present asks for attention: a red halo beating behind it (painted now, before the present) and a
     * red "!" bouncing over it (painted at the end of the frame, over everything). Still when the animation is off.
     */
    private emphasis(present: IPresent, x: number, y: number, size: number, height: number, t: number): void {
        const { ctx } = this
        const phase = phaseOf(present.name) * Math.PI * 2
        const motion = this.options.motion
        const beat = motion ? 0.5 + 0.5 * Math.sin(t * 5 + phase) : 0.6
        const cx = x + size / 2
        const cy = y + height / 2
        const radius = size * (0.85 + 0.3 * beat)
        const glow = ctx.createRadialGradient(cx, cy, size * 0.2, cx, cy, radius)
        glow.addColorStop(0, `rgba(255, 40, 40, ${0.55 + 0.4 * beat})`)
        glow.addColorStop(0.55, `rgba(255, 40, 40, ${0.25 + 0.25 * beat})`)
        glow.addColorStop(1, 'rgba(255, 45, 45, 0)')
        ctx.save()
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(cx, cy, radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()

        // where the top of the present is on the screen, and how big it is there
        const m = ctx.getTransform()
        const top = m.transformPoint(new DOMPoint(cx, y))
        const scale = Math.hypot(m.a, m.b) / this.dpr
        const bx = top.x / this.dpr
        const by = top.y / this.dpr
        const r = Math.max(9, size * scale * 0.28)
        const bounce = motion ? Math.abs(Math.sin(t * 4 + phase)) * r * 0.9 : 0
        this.badges.push(() => {
            const cyBadge = by - r - 3 - bounce
            ctx.save()
            ctx.fillStyle = '#e3192b'
            ctx.strokeStyle = '#ffffff'
            ctx.lineWidth = Math.max(1.5, r * 0.22)
            ctx.beginPath()
            ctx.arc(bx, cyBadge, r, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
            ctx.fillStyle = '#ffffff'
            ctx.font = `900 ${Math.round(r * 1.5)}px system-ui, "Segoe UI", sans-serif`
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText('!', bx, cyBadge + r * 0.06)
            ctx.restore()
        })
    }

    /** Remembers where a present went in this frame, as a box in CSS pixels of the canvas, for `presentAt`. */
    private hit(present: IPresent, x: number, y: number, w: number, h: number): void {
        const m = this.ctx.getTransform()
        const corners = [m.transformPoint(new DOMPoint(x, y)), m.transformPoint(new DOMPoint(x + w, y + h)),
            m.transformPoint(new DOMPoint(x + w, y)), m.transformPoint(new DOMPoint(x, y + h))]
        const xs = corners.map(c => c.x / this.dpr)
        const ys = corners.map(c => c.y / this.dpr)
        const left = Math.min(...xs)
        const top = Math.min(...ys)
        this.hits.push({ x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top, present })
    }

    /** The present under a point of the canvas (CSS pixels), the one painted last if they overlap. */
    presentAt(x: number, y: number): IPresent | undefined {
        for (let i = this.hits.length - 1; i >= 0; i--) {
            const b = this.hits[i]
            if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.present
        }
        return undefined
    }

    /** A present with its top-left corner at (x, y), turned around its bottom centre. */
    private drawPresent(state: EPresentState, paper: number, restarts: number, x: number, y: number, size: number, rotation: number, alpha: number): void {
        const { ctx } = this
        const height = size * PRESENT_H / PRESENT_W
        const patches = Math.min(3, restarts)
        const svg = this.svg(`present-${state}-${paper}-${patches}`, () => presentSvg(state, paper, patches))
        ctx.save()
        ctx.globalAlpha *= alpha
        ctx.translate(x + size / 2, y + height)
        ctx.rotate(rotation)
        this.sprite(svg, PRESENT_W, PRESENT_H, -size / 2, -height, size / PRESENT_W)
        ctx.restore()
    }

    /**
     * CrashLoopBackOff (PRD §5.1 as adjusted): the present wobbles on the pile, falls off, smashes into the snow,
     * lies there smoking while the world goes by, and flies back up to its spot — in a loop, like the pod restarting.
     * (x, y) is its spot on the pile, in screen coordinates.
     */
    private fallingPresent(present: IPresent, x: number, y: number, size: number, t: number): void {
        const { ctx } = this
        const u = this.h / 900
        const paper = paperOf(present.owner || present.name)
        const height = size * PRESENT_H / PRESENT_W
        const mood = moodOf(this.state.health)
        const drift = this.speed(mood) * 0.6
        const p = this.options.motion ? (t + phaseOf(present.name) * FALL_LOOP) % FALL_LOOP : (FALL_LAND + FALL_RISE) / 2

        const landX = x - (FALL_LAND - FALL_WOBBLE) * drift * 0.8
        const groundY = (px: number): number => this.background.groundAt(px + size / 2, this.scroll) - height * 0.88

        if (p < FALL_WOBBLE) {
            this.emphasis(present, x, y, size, height, t)
            this.drawPresent(EPresentState.Falling, paper, present.restarts, x, y, size, Math.sin(t * 40) * 0.08, 1)
            this.hit(present, x, y, size, height)
        }
        else if (p < FALL_LAND) {
            const k = (p - FALL_WOBBLE) / (FALL_LAND - FALL_WOBBLE)
            const fx = x - (p - FALL_WOBBLE) * drift * 0.8
            const fy = y + (groundY(fx) - y) * k * k
            this.emphasis(present, fx, fy, size, height, t)
            this.drawPresent(EPresentState.Falling, paper, present.restarts, fx, fy, size, -k * 2.6, 1)
            this.hit(present, fx, fy, size, height)
        }
        else if (p < FALL_RISE) {
            const lx = landX - (p - FALL_LAND) * drift
            const ly = groundY(lx)
            const since = p - FALL_LAND
            if (since < 0.3) {
                // The crash: a white burst behind the box.
                const r = size * (0.6 + since * 3)
                ctx.save()
                ctx.globalAlpha = 1 - since / 0.3
                ctx.fillStyle = '#fffbe6'
                ctx.beginPath()
                for (let i = 0; i < 16; i++) {
                    const a = i * Math.PI / 8
                    const rr = i % 2 ? r * 0.45 : r
                    ctx.lineTo(lx + size / 2 + Math.cos(a) * rr, ly + height * 0.7 + Math.sin(a) * rr * 0.6)
                }
                ctx.closePath()
                ctx.fill()
                ctx.restore()
            }
            this.emphasis(present, lx, ly, size, height, t)
            this.drawPresent(EPresentState.Broken, paper, present.restarts, lx, ly, size, 0.12, 1)
            this.hit(present, lx, ly, size, height)
            ctx.fillStyle = 'rgba(80, 84, 96, 0.45)'
            for (let i = 0; i < 3; i++) {
                const age = (since * 0.9 + i / 3) % 1
                ctx.globalAlpha = 1 - age
                ctx.beginPath()
                ctx.arc(lx + size * 0.5 + Math.sin(age * 6 + i) * 4 * u, ly - age * 40 * u, (4 + age * 10) * u, 0, Math.PI * 2)
                ctx.fill()
            }
            ctx.globalAlpha = 1
        }
        else {
            const k = (p - FALL_RISE) / (FALL_LOOP - FALL_RISE)
            const fromX = landX - (FALL_RISE - FALL_LAND) * drift
            const fromY = groundY(fromX)
            const rx = fromX + (x - fromX) * k
            const ry = fromY + (y - fromY) * k - Math.sin(k * Math.PI) * 80 * u
            ctx.save()
            ctx.globalAlpha = 0.5
            ctx.fillStyle = '#fff6b0'
            for (let i = 1; i <= 4; i++) {
                const kk = Math.max(0, k - i * 0.06)
                ctx.beginPath()
                ctx.arc(fromX + (x - fromX) * kk + size / 2, fromY + (y - fromY) * kk - Math.sin(kk * Math.PI) * 80 * u + height / 2, (5 - i) * u * 1.5, 0, Math.PI * 2)
                ctx.fill()
            }
            ctx.restore()
            this.emphasis(present, rx, ry, size, height, t)
            this.drawPresent(EPresentState.Falling, paper, present.restarts, rx, ry, size, (1 - k) * 0.6, 1)
            this.hit(present, rx, ry, size, height)
        }
    }

    /** The namespace plate on the side of the vehicle; red when its sack carries a broken present. */
    private label(sack: ISack, cx: number, cy: number, s: number): void {
        const { ctx } = this
        const troubled = sack.shown.some(p => !PLAIN.has(p.state))
        const px = Math.max(11, Math.round(15 * s))
        const name = sack.namespace.length > 24 ? `${sack.namespace.slice(0, 23)}…` : sack.namespace
        const count = sack.grouped > 0 ? `+${sack.grouped}` : ''
        ctx.save()
        ctx.font = `bold ${px}px system-ui, "Segoe UI", sans-serif`
        ctx.textBaseline = 'middle'
        const nameWidth = ctx.measureText(name).width
        const countWidth = count ? ctx.measureText(count).width : 0
        const icon = px * 1.15
        const pad = px * 0.55
        const width = nameWidth + (count ? pad + icon + px * 0.2 + countWidth : 0) + pad * 2
        const height = px * 1.7
        const x = cx - width / 2
        ctx.fillStyle = 'rgba(255, 248, 235, 0.95)'
        ctx.strokeStyle = troubled ? '#e3192b' : '#a87e1f'
        ctx.lineWidth = Math.max(1.5, 2 * s)
        ctx.beginPath()
        ctx.roundRect(x, cy - height / 2, width, height, height / 2)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = troubled ? '#8f0b21' : '#3a1f12'
        ctx.fillText(name, x + pad, cy + px * 0.05)
        if (count) {
            const ix = x + pad + nameWidth + pad
            this.drawPresent(EPresentState.Wrapped, 0, 0, ix, cy - icon * 0.6, icon, 0, 1)
            ctx.fillStyle = '#3a1f12'
            ctx.fillText(count, ix + icon + px * 0.2, cy + px * 0.05)
        }
        ctx.restore()
    }

    /** Walks the far (or the near) reindeer of the team, with where each one goes this frame. */
    private team(farPass: boolean, t: number, left: number, top: number, s: number, rs: number, ground: number, crashed: boolean, motion: boolean,
        visit: (x: number, y: number, scale: number, frame: number, rudolph: boolean) => void): void {
        for (let row = 0; row < ROWS; row++) {
            const rudolph = row === ROWS - 1
            if (rudolph && farPass) continue
            const far = farPass
            const scale = far ? rs * 0.92 : rs
            let x = left + (SLEIGH_W + TEAM_GAP + row * ROW) * s + (far ? 16 * s : 0)
            let y: number
            if (crashed) {
                // Scattered in the snow in front of the sleigh.
                x += (hash(row * 2 + (far ? 1 : 0), 51) - 0.5) * 40 * s
                y = ground - 128 * scale + (far ? -10 * s : 6 * s)
            }
            else {
                const gallopBob = motion ? Math.sin(t * 9 + row * 1.7 + (far ? 0.8 : 0)) * 4 * s : 0
                y = top + (18 - row * 16) * s + (far ? -14 * s : 0) + gallopBob
            }
            const frame = motion && !crashed ? Math.floor(t * 9 + row * 1.3 + (far ? 2 : 0)) % REINDEER_FRAMES : 0
            visit(x, y, scale, frame, rudolph)
        }
    }

    private reindeer(x: number, y: number, scale: number, frame: number, rudolph: boolean, crashed: boolean): void {
        const pose = crashed ? EReindeerPose.Down : EReindeerPose.Gallop
        const svg = this.svg(`deer-${pose}-${frame}-${rudolph}`, () => reindeerSvg(pose, frame, rudolph))
        this.sprite(svg, REINDEER_W, REINDEER_H, x, y, scale)
    }

    /** A rein from Santa's hand to a harness, sagging a little. */
    private rein(x1: number, y1: number, x2: number, y2: number, s: number, far: boolean): void {
        const { ctx } = this
        ctx.strokeStyle = far ? '#4a2c14' : '#6b3f1d'
        ctx.lineWidth = Math.max(1, 2.2 * s)
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 22 * s, x2, y2)
        ctx.stroke()
    }

    /** Rudolph's nose: a steady glow when every pod is fine, blinking when some fail. */
    private noseGlow(t: number, x: number, y: number, scale: number, crashed: boolean): void {
        const { ctx } = this
        const nose = crashed ? REINDEER_NOSE_DOWN : REINDEER_NOSE
        const nx = x + nose.x * scale
        const ny = y + nose.y * scale
        const failing = this.state.failing > 0
        const on = !failing || !this.options.motion || (t * 2.5) % 1 < 0.55
        const radius = (on ? (failing ? 30 : 20) : 12) * scale
        const alpha = on ? (failing ? 0.9 : 0.5 + 0.12 * Math.sin(t * 2)) : 0.2
        const glow = ctx.createRadialGradient(nx, ny, 0, nx, ny, radius)
        glow.addColorStop(0, `rgba(255, 70, 60, ${alpha})`)
        glow.addColorStop(1, 'rgba(255, 70, 60, 0)')
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = glow
        ctx.fillRect(nx - radius, ny - radius, radius * 2, radius * 2)
        ctx.restore()
    }

    private smoke(t: number, x: number, y: number, crashed: boolean, u: number): void {
        const { ctx } = this
        const interval = 0.12
        const life = crashed ? 3 : 2.2
        const puffs: ISmokePuff[] = []
        const newest = Math.floor(t / interval)
        for (let k = 0; k * interval < life; k++) {
            const emitted = (newest - k) * interval
            const age = t - emitted
            if (age < 0 || age > life) continue
            const wobble = Math.sin((newest - k) * 1.7) * 6 * u
            puffs.push(crashed
                ? { x: x + 60 * u + wobble + Math.sin(age * 2) * 10 * u, y: y - age * 70 * u, r: (8 + age * 16) * u, age, life }
                : { x: x - age * WORLD_SPEED * u * 0.5, y: y - age * 26 * u + wobble, r: (6 + age * 18) * u, age, life })
        }
        for (const p of puffs) {
            const fade = 1 - p.age / p.life
            ctx.fillStyle = `rgba(${crashed ? 70 : 90}, ${crashed ? 70 : 92}, ${crashed ? 78 : 104}, ${0.55 * fade})`
            ctx.beginPath()
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
            ctx.fill()
        }
    }

    /** A mound of snow. */
    private drift(x: number, y: number, rx: number, ry: number): void {
        const { ctx } = this
        const g = ctx.createLinearGradient(0, y - ry, 0, y + ry)
        g.addColorStop(0, '#f8fbff')
        g.addColorStop(1, '#c4d1ea')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0)
        ctx.ellipse(x, y, rx, ry * 0.4, 0, 0, Math.PI)
        ctx.fill()
    }

    /** Little stars circling over Santa's head after the crash. */
    private dizzy(t: number, x: number, y: number, s: number): void {
        const { ctx } = this
        ctx.fillStyle = '#ffe066'
        for (let i = 0; i < 5; i++) {
            const a = t * 3 + i * Math.PI * 2 / 5
            const sx = x + Math.cos(a) * 30 * s
            const sy = y + Math.sin(a) * 8 * s
            const r = (Math.sin(a) > 0 ? 6 : 4.5) * s
            ctx.beginPath()
            for (let p = 0; p < 10; p++) {
                const ang = -Math.PI / 2 + p * Math.PI / 5
                const rr = p % 2 ? r * 0.45 : r
                ctx.lineTo(sx + Math.cos(ang) * rr, sy + Math.sin(ang) * rr)
            }
            ctx.closePath()
            ctx.fill()
        }
    }

    /** "Ho ho ho!" now and then, when everything is fine. */
    private hoHoHo(t: number, x: number, y: number, s: number): void {
        const phase = t % 9
        if (phase > 2.6) return
        const { ctx } = this
        ctx.save()
        ctx.globalAlpha = Math.min(1, phase * 3, (2.6 - phase) * 3)
        ctx.font = `bold ${Math.round(24 * s)}px "Comic Sans MS", "Trebuchet MS", sans-serif`
        ctx.fillStyle = '#fff6e0'
        ctx.strokeStyle = 'rgba(20, 20, 50, 0.7)'
        ctx.lineWidth = 4 * s
        ctx.strokeText('Ho ho ho!', x, y - phase * 6 * s)
        ctx.fillText('Ho ho ho!', x, y - phase * 6 * s)
        ctx.restore()
    }
}
