/*
    RF8: synthesized with Web Audio, no files. Jingle bells when a present is delivered, a thud when one crashes.
    The browser keeps the audio suspended until the user acts on the page: `unlock()` is called from a click.
*/

const VOLUME = 0.12
/** Sounds closer than this are dropped: a rollout of thirty pods is one jingle, not thirty. */
const GAP_MS = 600

let audio: AudioContext | undefined
let lastAt = 0

const context = (): AudioContext | undefined => {
    if (!audio) {
        try {
            audio = new AudioContext()
        }
        catch {
            return undefined
        }
    }
    return audio
}

/** From a user gesture (the settings' OK, a click on the scene), so that later sounds are allowed. */
export const unlock = (): void => {
    const ctx = context()
    if (ctx && ctx.state === 'suspended') void ctx.resume()
}

const ready = (): AudioContext | undefined => {
    const ctx = context()
    if (!ctx || ctx.state !== 'running') return undefined
    const now = performance.now()
    if (now - lastAt < GAP_MS) return undefined
    lastAt = now
    return ctx
}

/** A small bell: a high partial and its octave, struck and dying away. */
const bell = (ctx: AudioContext, freq: number, at: number): void => {
    for (const [mult, gain] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) {
        const osc = ctx.createOscillator()
        const amp = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = freq * mult
        amp.gain.setValueAtTime(0, at)
        amp.gain.linearRampToValueAtTime(VOLUME * gain, at + 0.005)
        amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.9)
        osc.connect(amp).connect(ctx.destination)
        osc.start(at)
        osc.stop(at + 1)
    }
}

export const jingle = (): void => {
    const ctx = ready()
    if (!ctx) return
    const t = ctx.currentTime
    bell(ctx, 1318.5, t)
    bell(ctx, 1568, t + 0.09)
    bell(ctx, 2093, t + 0.18)
}

export const thud = (): void => {
    const ctx = ready()
    if (!ctx) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(140, t)
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.35)
    amp.gain.setValueAtTime(VOLUME * 2.2, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
    osc.connect(amp).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.5)
    // the crunch of the box: a short burst of noise
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length)
    const src = ctx.createBufferSource()
    const nAmp = ctx.createGain()
    src.buffer = noise
    nAmp.gain.value = VOLUME * 0.8
    src.connect(nAmp).connect(ctx.destination)
    src.start(t)
}
