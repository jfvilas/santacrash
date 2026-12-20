import { test, expect, Page } from '@playwright/test'
import { NAMESPACE, PODS_YAML, counter, findPresent, kubectl, kubectlApply, namespaceExists, openSantacrash, tabMenu, waitForPodStates } from './helpers'

/*
    Santa Crash against the dev Kwirth with real pods. The e2e deploys its own namespace with one pod per group of
    the counter and removes it at the end (only if it was not there before). One page for the whole file: the cost
    is loading the SPA, not Playwright; the tests share it and go in order.

    trace/screenshot/video 'off' and a goto('about:blank') at the end: the SPA leaves a WebSocket open and, with the
    trace on, the teardown hangs.
*/

test.describe.configure({ mode: 'serial' })

let page: Page
let createdNamespace = false

const numbers = async (): Promise<number[]> => {
    const text = await counter(page).innerText()
    return [...text.matchAll(/(\d+)/g)].map(m => Number(m[1]))
}

test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000)
    if (!(await namespaceExists())) {
        kubectlApply(PODS_YAML)
        createdNamespace = true
    }
    await waitForPodStates()
    page = await browser.newPage()
    await openSantacrash(page)
})

test.afterAll(async () => {
    await page?.goto('about:blank').catch(() => { })
    await page?.close().catch(() => { })
    if (createdNamespace) kubectl('delete', 'namespace', NAMESPACE, '--wait=false')
})

test('not started: the common screen, with the plugin icon', async () => {
    await expect(page.getByText('Santa Crash not started')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible()
})

test('Start opens the settings: Snow and Animation on, Sound off', async () => {
    await tabMenu(page, 'Start')
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('Santa Crash settings')).toBeVisible({ timeout: 10_000 })
    // MUI's Switch is role 'switch'
    await expect(dialog.getByRole('switch', { name: 'Snow' })).toBeChecked()
    await expect(dialog.getByRole('switch', { name: 'Animation' })).toBeChecked()
    await expect(dialog.getByRole('switch', { name: 'Sound' })).not.toBeChecked()
    await dialog.getByRole('button', { name: 'OK' }).click()
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 })
})

test('counter: 2 delivered, the other 2 crashed (or between two crashes)', async () => {
    await expect.poll(async () => (await numbers())[0], { timeout: 30_000 }).toBe(2)
    const [, crashed, wrapping] = await numbers()
    expect(crashed + wrapping).toBe(2)
    expect(crashed).toBeGreaterThanOrEqual(1)
})

test('legend: every state, with its count', async () => {
    for (const state of ['Running', 'Completed', 'Pending', 'Running, not ready', 'Terminating', 'CrashLoopBackOff', 'Failed', 'Out of memory', 'Image cannot be pulled', 'Unknown']) {
        await expect(page.getByText(state, { exact: true }).last()).toBeVisible()
    }
    const countOf = (state: string) => page.getByText(state, { exact: true }).last().locator('xpath=following-sibling::*[1]')
    await expect(countOf('Running')).toHaveText('1')
    await expect(countOf('Completed')).toHaveText('1')
    await expect(countOf('Image cannot be pulled')).toHaveText('1')
    await expect(countOf('Unknown')).toHaveText('0')
})

test('tooltip: the pod, its owner and its state in words', async () => {
    const text = await findPresent(page, '^badimage-')
    expect(text).toContain(`${NAMESPACE} · Deployment/badimage`)
    expect(text).toMatch(/Image cannot be pulled · (ErrImagePull|ImagePullBackOff)/)
})

test('click: the pod\'s letter to Santa, with its containers and events; its X closes it', async () => {
    expect(await findPresent(page, '^badimage-', true)).not.toBe('')
    const letter = page.getByTestId('santacrash-letter')
    await expect(letter).toBeVisible({ timeout: 10_000 })
    await expect(letter.getByText('To: Santa Claus · Lapland, North Pole')).toBeVisible()
    await expect(letter.getByText(/^From: badimage-.* \(santacrash-e2e\) · Deployment\/badimage$/)).toBeVisible()
    await expect(letter.getByText('Dear Santa,')).toBeVisible()
    await expect(letter.getByText(/My box is empty: my image cannot be pulled/)).toBeVisible()
    await expect(letter.getByText('My containers:')).toBeVisible({ timeout: 15_000 })
    await expect(letter.getByText(/^• app — waiting, (ErrImagePull|ImagePullBackOff)/)).toBeVisible()
    await expect(letter.getByText('What happened lately:')).toBeVisible()
    await expect(letter.getByText(/ ago — Warning /).first()).toBeVisible()
    await expect(letter.getByText('Yours,')).toBeVisible()
    await letter.getByRole('button', { name: 'Close letter' }).click()
    await expect(letter).toBeHidden()
})

test('the letter also closes with a click outside it', async () => {
    expect(await findPresent(page, '^badimage-', true)).not.toBe('')
    const letter = page.getByTestId('santacrash-letter')
    await expect(letter).toBeVisible({ timeout: 10_000 })
    const box = await page.locator('canvas').first().boundingBox()
    await page.mouse.click((box?.x ?? 0) + 20, (box?.y ?? 0) + 20)
    await expect(letter).toBeHidden()
})

test('Only broken: the broken presents stay; the counter still counts every pod', async () => {
    const before = await numbers()
    await page.getByText('Only broken').click()
    await expect(page.getByRole('switch', { name: 'Only broken' })).toBeChecked()
    await page.waitForTimeout(1200)
    expect(await findPresent(page, '^badimage-')).not.toBe('')
    expect((await numbers())[0]).toBe(before[0])
    await page.getByText('Only broken').click()
    await expect(page.getByRole('switch', { name: 'Only broken' })).not.toBeChecked()
})

test('live: a pod that goes away leaves the counter, and its new one comes', async () => {
    kubectl('scale', 'deployment/web', '-n', NAMESPACE, '--replicas=0')
    await expect.poll(async () => (await numbers())[0], { timeout: 60_000 }).toBe(1)
    kubectl('scale', 'deployment/web', '-n', NAMESPACE, '--replicas=1')
    await expect.poll(async () => (await numbers())[0], { timeout: 60_000 }).toBe(2)
})

test('⋮ → Settings while running: snow off, the channel goes on', async () => {
    await page.getByRole('button', { name: 'More' }).click()
    const item = page.getByRole('menuitem', { name: 'Settings' })
    await expect(item.locator('[data-testid="SettingsIcon"]')).toBeVisible()
    await item.click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('switch', { name: 'Snow' }).click()
    await dialog.getByRole('button', { name: 'OK' }).click()
    await expect(dialog).toBeHidden()
    await expect(counter(page)).toBeVisible()
})

test('full screen: the Kwirth bar, the hamburger and the drawer with the versions', async () => {
    await page.locator('canvas').first().click({ position: { x: 300, y: 40 } })
    await page.keyboard.press('Control+Shift+Enter')
    const bar = page.getByTestId('channel-app-bar')
    await expect(bar).toBeVisible({ timeout: 10_000 })
    await expect(bar.getByText('Santa Crash')).toBeVisible()
    await bar.getByRole('button', { name: 'More' }).click()
    await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeVisible()
    await expect(page.getByText(/^Santa Crash v\d+\.\d+\.\d+/)).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+Shift+Enter')
    await expect(bar).toBeHidden({ timeout: 10_000 })
})

test('Stop: back to the not-started screen', async () => {
    await tabMenu(page, 'Stop')
    await expect(page.getByText('Santa Crash not started')).toBeVisible({ timeout: 20_000 })
})
