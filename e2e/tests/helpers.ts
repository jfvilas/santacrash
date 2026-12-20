import { Page, expect } from '@playwright/test'
import { execFileSync } from 'child_process'

export const USER = process.env.SANTACRASH_E2E_USER ?? 'admin'
export const PASS = process.env.SANTACRASH_E2E_PASS ?? process.env.KWIRTH_E2E_PASS ?? ''
export const CLUSTER = process.env.SANTACRASH_E2E_CLUSTER ?? 'inCluster'
export const CHANNEL = 'santacrash'
/** The e2e's own namespace: created (and removed) by the e2e, never one of the user's. */
export const NAMESPACE = 'santacrash-e2e'

// Order of the resource selector's dropdowns: they stay mounted, so the indices are stable. Channel is the last one.
const COMBO_CLUSTER = 0
const COMBO_VIEW = 1
const COMBO_NAMESPACE = 2

// ── The cluster ────────────────────────────────────────────────────────────────────────────────────────────

export const kubectl = (...args: string[]): string => execFileSync('kubectl', args, { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] })

export const kubectlApply = (yaml: string): string => execFileSync('kubectl', ['apply', '-f', '-'], { input: yaml, encoding: 'utf-8' })

const namespacePhase = (): string => {
    try {
        return kubectl('get', 'namespace', NAMESPACE, '-o', 'jsonpath={.status.phase}').trim()
    }
    catch {
        return ''
    }
}

/** Whether the namespace is there; one still being deleted (a previous run) is waited out first (60 s at most). */
export const namespaceExists = async (): Promise<boolean> => {
    const deadline = Date.now() + 60_000
    while (namespacePhase() === 'Terminating' && Date.now() < deadline) await new Promise(r => setTimeout(r, 2000))
    return namespacePhase() === 'Active'
}

/** One pod per group of the counter: 🎁 a running one and a completed Job, 💥 a crash loop and a missing image. */
export const PODS_YAML = `
apiVersion: v1
kind: Namespace
metadata: { name: ${NAMESPACE} }
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: web, namespace: ${NAMESPACE} }
spec:
  replicas: 1
  selector: { matchLabels: { app: web } }
  template:
    metadata: { labels: { app: web } }
    spec:
      terminationGracePeriodSeconds: 1
      containers: [{ name: app, image: busybox:1.36, command: ['sh', '-c', 'sleep 1000000'] }]
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: crashloop, namespace: ${NAMESPACE} }
spec:
  replicas: 1
  selector: { matchLabels: { app: crashloop } }
  template:
    metadata: { labels: { app: crashloop } }
    spec:
      terminationGracePeriodSeconds: 1
      containers: [{ name: app, image: busybox:1.36, command: ['sh', '-c', 'sleep 2; exit 1'] }]
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: badimage, namespace: ${NAMESPACE} }
spec:
  replicas: 1
  selector: { matchLabels: { app: badimage } }
  template:
    metadata: { labels: { app: badimage } }
    spec:
      terminationGracePeriodSeconds: 1
      containers: [{ name: app, image: 'registry.invalid/santacrash/nope:1' }]
---
apiVersion: batch/v1
kind: Job
metadata: { name: done, namespace: ${NAMESPACE} }
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers: [{ name: app, image: busybox:1.36, command: ['sh', '-c', 'exit 0'] }]
`

/** Phase / reason of every pod of the namespace, one line each: what the waits below read. */
const podLines = (): string =>
    kubectl('get', 'pods', '-n', NAMESPACE, '-o', 'jsonpath={range .items[*]}{.metadata.name} {.status.phase} {.status.containerStatuses[0].ready} {.status.containerStatuses[0].restartCount} {.status.containerStatuses[0].state.waiting.reason}{"\\n"}{end}')

/** Waits (60 s at most) until the pods are in the states the e2e counts on. */
export const waitForPodStates = async (): Promise<void> => {
    const deadline = Date.now() + 60_000
    let lines = ''
    while (Date.now() < deadline) {
        lines = podLines()
        const line = (prefix: string): string => lines.split('\n').find(l => l.startsWith(prefix)) ?? ''
        const webReady = line('web-').includes(' Running true')
        const doneOk = line('done-').includes(' Succeeded ')
        const badImage = /ErrImagePull|ImagePullBackOff/.test(line('badimage-'))
        const crashed = Number(line('crashloop-').split(' ')[3] ?? 0) >= 1
        if (webReady && doneOk && badImage && crashed) return
        await new Promise(r => setTimeout(r, 2000))
    }
    throw new Error(`The e2e pods did not reach their states in 60 s:\n${lines}`)
}

// ── The app ────────────────────────────────────────────────────────────────────────────────────────────────

/** Login, waiting for the form or (session alive) the resource selector, and for the plugin's front to load. */
export async function login(page: Page): Promise<void> {
    await page.goto('/')
    const userField = page.getByLabel('User')
    const combo = page.getByRole('combobox').first()
    await Promise.race([
        // the front's dev server recompiles and can take a long while to paint (app start-up, not a response)
        userField.waitFor({ state: 'visible', timeout: 90_000 }).catch(() => { }),
        combo.waitFor({ state: 'visible', timeout: 90_000 }).catch(() => { })
    ])
    if (await userField.isVisible().catch(() => false)) {
        await userField.fill(USER)
        await page.getByLabel('Password').fill(PASS)
        await page.getByRole('button', { name: 'OK' }).click()
    }
    await expect(combo).toBeVisible({ timeout: 60_000 })
    // the plugins' fronts load after the login: picking the channel before that finds no santacrash
    await page.waitForFunction((id) => Boolean((window as unknown as { __kwirth_plugins__?: Record<string, unknown> }).__kwirth_plugins__?.[id]), CHANNEL, { timeout: 60_000 })
    await page.waitForTimeout(1000)
}

async function pickCombo(page: Page, index: number, option: string): Promise<void> {
    await page.getByRole('combobox').nth(index).click()
    await page.getByRole('listbox').waitFor({ state: 'visible', timeout: 5000 })
    await page.getByRole('option', { name: option, exact: true }).click()
    await page.waitForTimeout(600)
}

/** Cluster → View=namespace → the e2e namespace → channel santacrash → ADD (added, not started). */
export async function openSantacrash(page: Page): Promise<void> {
    await login(page)
    await pickCombo(page, COMBO_CLUSTER, CLUSTER)
    await pickCombo(page, COMBO_VIEW, 'namespace')
    // multi-select: it stays open after choosing, closed by hand
    await page.getByRole('combobox').nth(COMBO_NAMESPACE).click()
    await page.getByRole('listbox').waitFor({ state: 'visible', timeout: 5000 })
    await page.getByRole('option', { name: NAMESPACE, exact: true }).click()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(600)
    const count = await page.getByRole('combobox').count()
    await page.getByRole('combobox').nth(count - 1).click()
    await page.getByRole('option').filter({ hasText: new RegExp(`^${CHANNEL}$`) }).first().click()
    await page.waitForTimeout(400)
    await page.getByRole('button', { name: 'ADD' }).click()
    await page.waitForTimeout(1500)
}

/** Opens the active tab's menu (the core's gear on the tab) and picks an entry. */
export async function tabMenu(page: Page, entry: 'Start' | 'Stop'): Promise<void> {
    await page.locator('[data-testid="SettingsIcon"]').first().click({ force: true })
    await page.getByRole('menuitem', { name: entry, exact: true }).click()
}

/** The text of the counter line ('🎁 Delivered N · 💥 Crashed N · ⏳ Wrapping N'). */
export const counter = (page: Page) => page.getByText(/Delivered \d+ · 💥 Crashed \d+ · ⏳ Wrapping \d+/).first()

/**
 * Moves the mouse over the train, inside the page and frame by frame (the sleigh bobs), until the tooltip shows
 * a pod whose text matches; then, with `click`, clicks it in that same instant. Returns the tooltip's text, or ''.
 */
export async function findPresent(page: Page, match: string, click = false): Promise<string> {
    return page.evaluate(async ([pattern, doClick]) => {
        const re = new RegExp(pattern as string)
        const canvas = document.querySelector('canvas')
        if (!canvas) return ''
        const r = canvas.getBoundingClientRect()
        const tick = () => new Promise(res => setTimeout(res, 0))
        // the sleigh band only (the sky holds no present), with a budget: an empty answer, never the test's timeout
        const t0 = performance.now()
        for (let y = r.top + r.height * 0.5; y < r.bottom - 4 && performance.now() - t0 < 60_000; y += 8) {
            for (let x = r.left + r.width * 0.1; x < r.left + r.width * 0.5; x += 8) {
                canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true }))
                await tick()
                const tip = document.querySelector('.MuiPaper-elevation6') as HTMLElement | null
                if (tip && re.test(tip.innerText)) {
                    const text = tip.innerText
                    if (doClick) canvas.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y, bubbles: true }))
                    return text
                }
            }
        }
        return ''
    }, [match, click] as const)
}
