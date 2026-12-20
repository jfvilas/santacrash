import { Scene } from '../src/front/scene/Scene'
import { EPresentState, IPresent } from '../src/common/SantacrashTypes'
import { PAPERS, presentSvg } from '../src/front/scene/art/Present'
import { elfSvg, sackSvg, wagonSvg } from '../src/front/scene/art/Cargo'

/*
    Preview of the scene outside Kwirth (PLAN §2). Not published: it exists to iterate on the art.

    URL parameters, for screenshots:
      ns        namespaces (default 1)
      pods      pods per namespace (default 10)
      broken    pods per namespace that are not fine, cycling through every state (default 0)
      bad       how many namespaces get those broken pods (default all)
      health    0..100: forces the health instead of computing it from the presents
      t         freeze the clock at t ms          snow=0   motion=0   ui=0
      gallery=1 every present state in every paper, the sack, the wagon and the elf, big
*/

const params = new URLSearchParams(location.search)
const num = (name: string, fallback: number): number => {
    const value = params.get(name)
    return value === null ? fallback : Number(value)
}

const BAD_STATES = [
    EPresentState.Falling, EPresentState.Broken, EPresentState.Burst, EPresentState.Empty, EPresentState.Wrapping,
    EPresentState.Untied, EPresentState.Fading, EPresentState.Opened, EPresentState.Coal,
]
const FAILING = new Set<EPresentState>([EPresentState.Falling, EPresentState.Broken, EPresentState.Burst, EPresentState.Empty, EPresentState.Coal])
const NAMESPACES = ['web-shop', 'payments', 'kube-system', 'monitoring', 'orders', 'catalog', 'auth', 'ingress', 'search', 'mail', 'reports', 'cache', 'batch', 'gateway', 'billing', 'logs']

const makePresents = (): IPresent[] => {
    const namespaces = num('ns', 1)
    const pods = num('pods', 10)
    const broken = num('broken', 0)
    const bad = num('bad', namespaces)
    const presents: IPresent[] = []
    for (let i = 0; i < namespaces; i++) {
        const namespace = NAMESPACES[i % NAMESPACES.length] + (i >= NAMESPACES.length ? `-${i}` : '')
        for (let j = 0; j < pods; j++) {
            const isBad = i < bad && j >= pods - broken
            const state = isBad ? BAD_STATES[(j + i * 3) % BAD_STATES.length] : EPresentState.Wrapped
            presents.push({
                namespace,
                name: `${namespace}-pod-${j}`,
                owner: `Deployment/${namespace}-${j % 3}`,
                state,
                restarts: state === EPresentState.Falling ? 3 : isBad ? j % 3 : 0,
            })
        }
    }
    return presents
}

const gallery = (): void => {
    document.body.style.overflow = 'auto'
    document.body.style.background = '#1b2448'
    const root = document.createElement('div')
    root.style.cssText = 'display: grid; grid-template-columns: repeat(7, 150px); gap: 8px; padding: 12px; color: #fff; font: 12px system-ui'
    const cell = (svg: string, caption: string, width = 140): void => {
        const box = document.createElement('div')
        box.style.cssText = 'display: flex; flex-direction: column; align-items: center; gap: 4px'
        const img = document.createElement('img')
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
        img.style.width = `${width}px`
        box.append(img, caption)
        root.append(box)
    }
    const states = [EPresentState.Wrapped, EPresentState.Wrapping, EPresentState.Untied, EPresentState.Broken, EPresentState.Burst, EPresentState.Empty, EPresentState.Opened]
    for (const state of states) cell(presentSvg(state, 0, 0), state)
    cell(presentSvg(EPresentState.Coal, 0, 0), 'coal')
    for (let r = 1; r <= 3; r++) cell(presentSvg(EPresentState.Wrapped, 1, r), `restarts ${r}`)
    for (let paper = 0; paper < PAPERS; paper++) cell(presentSvg(EPresentState.Wrapped, paper, 0), `paper ${paper}`)
    cell(sackSvg(), 'sack')
    cell(wagonSvg(false), 'wagon')
    cell(wagonSvg(true), 'wagon crashed')
    cell(elfSvg(), 'elf', 70)
    document.getElementById('stage')?.remove()
    document.getElementById('controls')?.remove()
    document.body.append(root)
}

if (params.get('gallery') === '1') gallery()
else {
    const canvas = document.getElementById('scene') as HTMLCanvasElement
    const health = document.getElementById('health') as HTMLInputElement
    const healthValue = document.getElementById('healthValue') as HTMLSpanElement
    const snow = document.getElementById('snow') as HTMLInputElement
    const motion = document.getElementById('motion') as HTMLInputElement
    const presents = makePresents()
    const fine = presents.filter(p => p.state === EPresentState.Wrapped || p.state === EPresentState.Opened).length
    const failing = presents.filter(p => FAILING.has(p.state)).length

    health.value = params.get('health') ?? String(Math.round(presents.length ? fine / presents.length * 100 : 100))
    snow.checked = params.get('snow') !== '0'
    motion.checked = params.get('motion') !== '0'
    if (params.get('ui') === '0') document.getElementById('controls')?.classList.add('hidden')

    const scene = new Scene(canvas)
    const apply = (): void => {
        healthValue.textContent = `${health.value}%`
        scene.setState({ health: Number(health.value) / 100, failing, presents })
        scene.setOptions({ snow: snow.checked, motion: motion.checked })
    }
    const fit = (): void => scene.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1)

    for (const input of [health, snow, motion]) input.addEventListener('input', apply)
    window.addEventListener('resize', fit)
    fit()
    apply()
    const frozen = params.get('t')
    if (frozen !== null) scene.renderAt(Number(frozen))
    else scene.start()

    // hits=1 (with t=): tints in cyan what `presentAt` answers, to check the mouse boxes against the presents.
    if (params.get('hits') === '1' && frozen !== null) {
        window.setTimeout(() => {
            const ctx = canvas.getContext('2d')
            if (!ctx) return
            const step = 4
            ctx.fillStyle = 'rgba(0, 255, 255, 0.45)'
            for (let y = 0; y < window.innerHeight; y += step) {
                for (let x = 0; x < window.innerWidth; x += step) {
                    if (scene.presentAt(x, y)) ctx.fillRect(x, y, step, step)
                }
            }
        }, 700)
    }
}
