import { ISnowflake, IStar } from './SceneTypes'

/*
    The night, painted by code in layers (PLAN §2). Everything is a FUNCTION of the time and of the world position,
    never accumulated state: the same t always paints the same picture (renderAt for screenshots), and the
    landscape is endless without tiles.

    Sizes are in "units": one unit is 1/900 of the canvas height, so the scene looks the same at any size.
    The layers scroll left at different speeds (parallax): the sleigh flies right.
*/

/** How fast the world goes by, in units per second, for a layer with parallax 1. */
export const WORLD_SPEED = 260

const STARS = 170
const FLAKES = 190

/** Deterministic pseudo-random in [0, 1) for an integer and a seed. */
export const hash = (i: number, seed: number): number => {
    const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
    return s - Math.floor(s)
}

/** Triangle wave in [0, 1]: sharp peaks for the mountains. */
const tri = (u: number): number => 1 - Math.abs(2 * (u - Math.floor(u)) - 1)

const stars: IStar[] = Array.from({ length: STARS }, (_, i) => ({
    x: hash(i, 1),
    y: Math.pow(hash(i, 2), 1.4) * 0.62,
    r: 0.6 + hash(i, 3) * 1.5,
    phase: hash(i, 4) * Math.PI * 2,
}))

const flakes: ISnowflake[] = Array.from({ length: FLAKES }, (_, i) => ({
    x: hash(i, 11),
    y: hash(i, 12),
    r: 1 + hash(i, 13) * 2.6,
    speed: 0.05 + hash(i, 14) * 0.09,
    drift: 0.6 + hash(i, 15) * 1.6,
}))

export class Background {
    private w = 0
    private h = 0
    private u = 1

    resize(width: number, height: number): void {
        this.w = width
        this.h = height
        this.u = height / 900
    }

    /** Ground line (top of the snow in the foreground) at a screen x, in pixels. */
    groundAt = (x: number, scroll: number): number => {
        const wx = (x + scroll * 0.6) / this.u
        return this.h * 0.86 - this.u * 14 * (0.5 + 0.5 * Math.sin(wx / 520 + 0.4))
    }

    /** Everything behind the sleigh. `scroll` = world distance flown, in pixels. */
    drawBack(ctx: CanvasRenderingContext2D, t: number, scroll: number): void {
        this.sky(ctx, t)
        this.moon(ctx)
        this.mountains(ctx, scroll * 0.08)
        this.hills(ctx, scroll * 0.25)
        this.village(ctx, scroll * 0.6, t)
    }

    private sky(ctx: CanvasRenderingContext2D, t: number): void {
        const { w, h } = this
        const sky = ctx.createLinearGradient(0, 0, 0, h)
        sky.addColorStop(0, '#060a1f')
        sky.addColorStop(0.45, '#14214d')
        sky.addColorStop(0.8, '#2f4479')
        sky.addColorStop(1, '#4a5f93')
        ctx.fillStyle = sky
        ctx.fillRect(0, 0, w, h)

        // A faint aurora, slowly breathing: wide blurred ribbons that fade out at both ends.
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.filter = `blur(${Math.round(h * 0.035)}px)`
        ctx.lineCap = 'round'
        for (let band = 0; band < 2; band++) {
            const alpha = 0.16 + 0.06 * Math.sin(t * 0.4 + band * 1.7)
            const g = ctx.createLinearGradient(w * 0.3, 0, w, 0)
            g.addColorStop(0, 'rgba(80, 255, 170, 0)')
            g.addColorStop(0.35, `rgba(80, 255, 170, ${alpha})`)
            g.addColorStop(0.75, `rgba(90, 200, 255, ${alpha * 0.8})`)
            g.addColorStop(1, 'rgba(90, 200, 255, 0)')
            ctx.strokeStyle = g
            ctx.lineWidth = h * (0.07 - band * 0.025)
            ctx.beginPath()
            for (let x = w * 0.3; x <= w * 1.02; x += 12) {
                const y = h * (0.17 + band * 0.08) + Math.sin(x / (w * 0.12) + t * 0.25 + band * 2) * h * 0.05
                if (x === w * 0.3) ctx.moveTo(x, y)
                else ctx.lineTo(x, y)
            }
            ctx.stroke()
        }
        ctx.restore()

        ctx.fillStyle = '#ffffff'
        for (const s of stars) {
            ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1.2 + s.r) + s.phase))
            ctx.beginPath()
            ctx.arc(s.x * w, s.y * h, s.r * Math.max(0.8, this.u), 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.globalAlpha = 1
    }

    private moon(ctx: CanvasRenderingContext2D): void {
        const x = this.w * 0.14
        const y = this.h * 0.2
        const r = this.h * 0.075
        const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 4)
        halo.addColorStop(0, 'rgba(255, 244, 214, 0.35)')
        halo.addColorStop(1, 'rgba(255, 244, 214, 0)')
        ctx.fillStyle = halo
        ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
        const disc = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r)
        disc.addColorStop(0, '#fffbea')
        disc.addColorStop(1, '#f1e3b4')
        ctx.fillStyle = disc
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(190, 172, 120, 0.35)'
        for (const [dx, dy, dr] of [[-0.3, -0.2, 0.18], [0.25, 0.15, 0.24], [-0.1, 0.4, 0.12], [0.35, -0.35, 0.1]]) {
            ctx.beginPath()
            ctx.arc(x + dx * r, y + dy * r, dr * r, 0, Math.PI * 2)
            ctx.fill()
        }
    }

    private mountains(ctx: CanvasRenderingContext2D, scroll: number): void {
        const { w, h, u } = this
        const base = h * 0.7
        const ridge = (x: number): number => {
            const wx = (x + scroll) / u
            return base - u * (230 * tri(wx / 760 + 0.3) * 0.6 + 230 * tri(wx / 410 + 0.7) * 0.28 + 230 * tri(wx / 190) * 0.12)
        }
        const path = new Path2D()
        path.moveTo(0, h)
        for (let x = 0; x <= w + 8; x += 6) path.lineTo(x, ridge(x))
        path.lineTo(w, h)
        path.closePath()
        const g = ctx.createLinearGradient(0, base - u * 230, 0, base)
        g.addColorStop(0, '#4a5890')
        g.addColorStop(1, '#2c3866')
        ctx.fillStyle = g
        ctx.fill(path)
        // Snow caps: the part of the mountain above a wavy line.
        ctx.save()
        ctx.clip(path)
        ctx.fillStyle = '#c3cfec'
        ctx.beginPath()
        ctx.moveTo(0, 0)
        for (let x = 0; x <= w + 8; x += 6) {
            const wx = (x + scroll) / u
            ctx.lineTo(x, base - u * (120 + 14 * Math.sin(wx / 23) + 8 * Math.sin(wx / 9)))
        }
        ctx.lineTo(w, 0)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
    }

    private hills(ctx: CanvasRenderingContext2D, scroll: number): void {
        const { w, h, u } = this
        const base = h * 0.8
        const hill = (x: number): number => {
            const wx = (x + scroll) / u
            return base - u * (70 * (0.5 + 0.5 * Math.sin(wx / 300)) + 45 * (0.5 + 0.5 * Math.sin(wx / 170 + 1.3)))
        }
        ctx.beginPath()
        ctx.moveTo(0, h)
        for (let x = 0; x <= w + 8; x += 6) ctx.lineTo(x, hill(x))
        ctx.lineTo(w, h)
        ctx.closePath()
        const g = ctx.createLinearGradient(0, base - u * 115, 0, h)
        g.addColorStop(0, '#c9d6ee')
        g.addColorStop(1, '#7f93bd')
        ctx.fillStyle = g
        ctx.fill()

        // Pines on the hills, on a lattice of the world so that they scroll with it.
        const step = 46
        const first = Math.floor(scroll / u / step) - 2
        const last = Math.ceil((scroll + w) / u / step) + 2
        for (let i = first; i <= last; i++) {
            if (hash(i, 21) > 0.55) continue
            const x = (i * step + hash(i, 22) * step * 0.8) * u - scroll
            const size = (28 + hash(i, 23) * 26) * u
            this.pine(ctx, x, hill(x) + size * 0.12, size)
        }
    }

    private pine(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
        ctx.fillStyle = '#3b2a20'
        ctx.fillRect(x - size * 0.05, y - size * 0.18, size * 0.1, size * 0.2)
        for (let tier = 0; tier < 3; tier++) {
            const top = y - size * (0.45 + tier * 0.27)
            const half = size * (0.34 - tier * 0.08)
            const bottom = y - size * (0.14 + tier * 0.27)
            ctx.fillStyle = '#1d4a3a'
            ctx.beginPath()
            ctx.moveTo(x, top)
            ctx.lineTo(x + half, bottom)
            ctx.lineTo(x - half, bottom)
            ctx.closePath()
            ctx.fill()
            ctx.fillStyle = '#e8f0fb'
            ctx.beginPath()
            ctx.moveTo(x, top)
            ctx.lineTo(x + half * 0.55, top + (bottom - top) * 0.5)
            ctx.quadraticCurveTo(x, top + (bottom - top) * 0.62, x - half * 0.55, top + (bottom - top) * 0.5)
            ctx.closePath()
            ctx.fill()
        }
    }

    private village(ctx: CanvasRenderingContext2D, scroll: number, t: number): void {
        const { w, h, u } = this
        const ground = (x: number): number => this.groundAt(x, scroll / 0.6)

        // Houses first, then the snow in front of their feet.
        const step = 170
        const first = Math.floor(scroll / u / step) - 1
        const last = Math.ceil((scroll + w) / u / step) + 1
        for (let i = first; i <= last; i++) {
            const kind = hash(i, 31)
            if (kind > 0.62) continue
            const x = (i * step + hash(i, 32) * 50) * u - scroll
            if (kind < 0.07) this.church(ctx, x, ground(x) + 6 * u, i)
            else this.house(ctx, x, ground(x) + 6 * u, i, t)
        }

        ctx.beginPath()
        ctx.moveTo(0, h)
        for (let x = 0; x <= w + 8; x += 6) ctx.lineTo(x, ground(x))
        ctx.lineTo(w, h)
        ctx.closePath()
        const g = ctx.createLinearGradient(0, h * 0.82, 0, h)
        g.addColorStop(0, '#eef3fc')
        g.addColorStop(1, '#a9b9da')
        ctx.fillStyle = g
        ctx.fill()
    }

    private window(ctx: CanvasRenderingContext2D, x: number, y: number, ww: number, wh: number, lit: boolean): void {
        if (lit) {
            ctx.save()
            ctx.shadowColor = 'rgba(255, 200, 90, 0.9)'
            ctx.shadowBlur = ww * 1.4
            ctx.fillStyle = '#ffd36b'
            ctx.fillRect(x, y, ww, wh)
            ctx.restore()
        }
        else {
            ctx.fillStyle = '#26304d'
            ctx.fillRect(x, y, ww, wh)
        }
        ctx.strokeStyle = '#3a2418'
        ctx.lineWidth = Math.max(1, ww * 0.12)
        ctx.strokeRect(x, y, ww, wh)
        ctx.beginPath()
        ctx.moveTo(x + ww / 2, y)
        ctx.lineTo(x + ww / 2, y + wh)
        ctx.moveTo(x, y + wh / 2)
        ctx.lineTo(x + ww, y + wh / 2)
        ctx.stroke()
    }

    private snowRoof(ctx: CanvasRenderingContext2D, left: number, right: number, eave: number, apex: number, peakX: number): void {
        const u = this.u
        ctx.fillStyle = '#4a2f2a'
        ctx.beginPath()
        ctx.moveTo(left, eave)
        ctx.lineTo(peakX, apex)
        ctx.lineTo(right, eave)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#f4f8ff'
        ctx.beginPath()
        ctx.moveTo(left - 4 * u, eave + 2 * u)
        ctx.lineTo(peakX, apex - 5 * u)
        ctx.lineTo(right + 4 * u, eave + 2 * u)
        ctx.quadraticCurveTo(right - 6 * u, eave - 6 * u, (peakX + right) / 2, (apex + eave) / 2 + 2 * u)
        ctx.lineTo(peakX, apex + 4 * u)
        ctx.lineTo((peakX + left) / 2, (apex + eave) / 2 + 2 * u)
        ctx.quadraticCurveTo(left + 6 * u, eave - 6 * u, left - 4 * u, eave + 2 * u)
        ctx.closePath()
        ctx.fill()
    }

    private house(ctx: CanvasRenderingContext2D, x: number, ground: number, i: number, t: number): void {
        const u = this.u
        const bw = (70 + hash(i, 33) * 40) * u
        const bh = (44 + hash(i, 34) * 26) * u
        const walls = ['#7a4f3c', '#8e5f45', '#5b6a8c', '#6e7a54'][Math.floor(hash(i, 35) * 4)]
        const top = ground - bh
        // Chimney with a thread of smoke.
        const cx = x + bw * 0.68
        ctx.fillStyle = '#5a3a30'
        ctx.fillRect(cx, top - bh * 0.62, 10 * u, bh * 0.5)
        ctx.fillStyle = 'rgba(210, 218, 240, 0.35)'
        for (let p = 0; p < 4; p++) {
            const age = (t * 0.5 + p / 4 + hash(i, 36)) % 1
            ctx.beginPath()
            ctx.arc(cx + 5 * u - age * 18 * u, top - bh * 0.62 - age * 40 * u, (3 + age * 7) * u, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.fillStyle = walls
        ctx.fillRect(x, top, bw, bh)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'
        ctx.fillRect(x + bw * 0.72, top, bw * 0.28, bh)
        this.snowRoof(ctx, x - 8 * u, x + bw + 8 * u, top + 2 * u, top - bh * 0.6, x + bw / 2)
        const ww = 13 * u
        this.window(ctx, x + bw * 0.14, top + bh * 0.28, ww, ww, hash(i, 37) < 0.8)
        this.window(ctx, x + bw * 0.62, top + bh * 0.28, ww, ww, hash(i, 38) < 0.6)
        ctx.fillStyle = '#3a2418'
        ctx.fillRect(x + bw * 0.38, ground - bh * 0.5, bw * 0.17, bh * 0.5)
        ctx.fillStyle = '#f2c14e'
        ctx.beginPath()
        ctx.arc(x + bw * 0.51, ground - bh * 0.25, 1.6 * u, 0, Math.PI * 2)
        ctx.fill()
        // A wreath on some doors.
        if (hash(i, 39) < 0.5) {
            ctx.strokeStyle = '#2f7a46'
            ctx.lineWidth = 3 * u
            ctx.beginPath()
            ctx.arc(x + bw * 0.465, ground - bh * 0.36, 5 * u, 0, Math.PI * 2)
            ctx.stroke()
        }
    }

    private church(ctx: CanvasRenderingContext2D, x: number, ground: number, i: number): void {
        const u = this.u
        const bw = 90 * u
        const bh = 60 * u
        const top = ground - bh
        const tw = 32 * u
        const th = 70 * u
        ctx.fillStyle = '#8f8aa3'
        ctx.fillRect(x, top, bw, bh)
        ctx.fillRect(x + bw - tw, top - th, tw, th)
        this.snowRoof(ctx, x - 6 * u, x + bw - tw + 4 * u, top + 2 * u, top - 34 * u, x + (bw - tw) / 2)
        this.snowRoof(ctx, x + bw - tw - 5 * u, x + bw + 5 * u, top - th + 2 * u, top - th - 48 * u, x + bw - tw / 2)
        ctx.strokeStyle = '#f2c14e'
        ctx.lineWidth = 2.4 * u
        ctx.beginPath()
        const sx = x + bw - tw / 2
        const sy = top - th - 52 * u
        ctx.moveTo(sx, sy)
        ctx.lineTo(sx, sy - 14 * u)
        ctx.moveTo(sx - 5 * u, sy - 9 * u)
        ctx.lineTo(sx + 5 * u, sy - 9 * u)
        ctx.stroke()
        this.window(ctx, x + bw - tw / 2 - 6 * u, top - th * 0.7, 12 * u, 16 * u, true)
        this.window(ctx, x + 14 * u, top + 16 * u, 12 * u, 18 * u, hash(i, 41) < 0.9)
        this.window(ctx, x + 36 * u, top + 16 * u, 12 * u, 18 * u, true)
    }

    /** The snow falling in front of everything. */
    drawSnow(ctx: CanvasRenderingContext2D, t: number, windPx: number): void {
        const { w, h, u } = this
        ctx.fillStyle = '#ffffff'
        for (const f of flakes) {
            const y = ((f.y + t * f.speed) % 1) * (h + 20) - 10
            const x = (((f.x * w - windPx * f.r * 0.25 + Math.sin(t * f.drift + f.x * 20) * 12 * u) % w) + w) % w
            ctx.globalAlpha = 0.45 + f.r * 0.15
            ctx.beginPath()
            ctx.arc(x, y, f.r * Math.max(0.8, u), 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.globalAlpha = 1
    }
}
