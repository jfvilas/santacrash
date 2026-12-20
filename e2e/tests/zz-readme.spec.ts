import { test, expect, Page } from '@playwright/test'
import { NAMESPACE, PODS_YAML, findPresent, kubectl, kubectlApply, namespaceExists, openSantacrash, tabMenu, waitForPodStates } from './helpers'

/*
    README captures (docs/screenshots/*.png). Not an assertion test: it drives the app and takes screenshots.
    zz- so it runs last. It deploys the e2e's pods plus a few more, so the sleigh carries a real-looking load (nine
    healthy presents and three broken ones: the sleigh smokes), and removes the namespace at the end. It does not
    run over a namespace it did not create.

    trace/screenshot/video 'off' and a goto('about:blank') at the end: the SPA leaves a WebSocket open and, with the
    trace on, the teardown hangs.
*/
test.use({ trace: 'off', screenshot: 'off', video: 'off', viewport: { width: 1400, height: 900 } })

const SHOTS = '../docs/screenshots'   // relative to plugins/santacrash/e2e (Playwright's cwd)

const MORE_PODS_YAML = `
apiVersion: apps/v1
kind: Deployment
metadata: { name: api, namespace: ${NAMESPACE} }
spec:
  replicas: 3
  selector: { matchLabels: { app: api } }
  template:
    metadata: { labels: { app: api } }
    spec:
      terminationGracePeriodSeconds: 1
      containers: [{ name: app, image: busybox:1.36, command: ['sh', '-c', 'sleep 1000000'] }]
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: oom, namespace: ${NAMESPACE} }
spec:
  replicas: 1
  selector: { matchLabels: { app: oom } }
  template:
    metadata: { labels: { app: oom } }
    spec:
      terminationGracePeriodSeconds: 1
      containers:
        - name: app
          image: busybox:1.36
          command: ['sh', '-c', 'sleep 3; tail /dev/zero']
          resources: { limits: { memory: 24Mi } }
`

/** Every web and api pod running, and the oom one killed at least once (60 s at most). */
const waitForMorePods = async (): Promise<void> => {
    const deadline = Date.now() + 60_000
    while (Date.now() < deadline) {
        const pods = kubectl('get', 'pods', '-n', NAMESPACE, '--no-headers').split('\n').filter(Boolean)
        const running = pods.filter(l => /^(web|api)-/.test(l) && / 1\/1 +Running /.test(l)).length
        const oom = pods.find(l => l.startsWith('oom-')) ?? ''
        if (running === 8 && Number(oom.trim().split(/\s+/)[3] ?? 0) >= 1) return
        await new Promise(r => setTimeout(r, 2000))
    }
    throw new Error('The README pods did not reach their states in 60 s')
}

const settle = (page: Page): Promise<void> => page.waitForTimeout(1500)

test('capture: Santa Crash README images', async ({ page }) => {
    test.setTimeout(300_000)
    test.skip(await namespaceExists(), `${NAMESPACE} already exists: the captures only run over their own pods`)
    kubectlApply(PODS_YAML)
    try {
        kubectlApply(MORE_PODS_YAML)
        kubectl('scale', '-n', NAMESPACE, 'deployment/web', '--replicas=5')
        await waitForPodStates()
        await waitForMorePods()

        await openSantacrash(page)

        // 1. Start: the settings dialog.
        await tabMenu(page, 'Start')
        const dialog = page.getByRole('dialog')
        await expect(dialog).toBeVisible({ timeout: 10_000 })
        await settle(page)
        await dialog.screenshot({ path: `${SHOTS}/settings.png` })
        await dialog.getByRole('button', { name: 'OK', exact: true }).click()
        await expect(page.locator('canvas')).toHaveCount(1, { timeout: 20_000 })

        // 2. The scene: the sleigh smoking with its load, the counter and the legend.
        await page.waitForTimeout(5000)
        await page.screenshot({ path: `${SHOTS}/scene.png` })

        // 3. The tooltip of a broken present.
        expect(await findPresent(page, '^badimage-')).not.toBe('')
        await page.screenshot({ path: `${SHOTS}/tooltip.png` })

        // 4. The pod's letter to Santa.
        expect(await findPresent(page, '^oom-', true)).not.toBe('')
        const letter = page.getByTestId('santacrash-letter')
        await expect(letter.getByText('What happened lately:')).toBeVisible({ timeout: 15_000 })
        await settle(page)
        await page.screenshot({ path: `${SHOTS}/letter.png` })
        await letter.getByRole('button', { name: 'Close letter' }).click()
        await expect(letter).toBeHidden()

        // 5. Only broken.
        await page.getByText('Only broken').click()
        await settle(page)
        await page.screenshot({ path: `${SHOTS}/only-broken.png` })
        await page.getByText('Only broken').click()

        // 6. Full screen, with the Kwirth bar, and its drawer.
        await page.locator('canvas').first().click({ position: { x: 600, y: 40 } })
        await page.keyboard.press('Control+Shift+Enter')
        await expect(page.getByTestId('channel-app-bar')).toBeVisible({ timeout: 10_000 })
        await page.waitForTimeout(2500)
        await page.screenshot({ path: `${SHOTS}/fullscreen.png` })
        await page.getByRole('button', { name: 'More' }).click()
        await settle(page)
        await page.screenshot({ path: `${SHOTS}/drawer.png` })
        await page.keyboard.press('Escape')
        await page.keyboard.press('Control+Shift+Enter')
        await page.waitForTimeout(800)

        await tabMenu(page, 'Stop')
    }
    finally {
        await page.goto('about:blank').catch(() => { })
        kubectl('delete', 'namespace', NAMESPACE, '--wait=false')
    }
})
