import { chromium } from 'playwright-core'
import fs from 'fs'
import os from 'os'
import path from 'path'

/*
    Screenshots of the scene preview, one per case, into preview/out/shots. Uses the Chromium that Playwright
    already installed on this machine (~/.cache/ms-playwright), the headless shell.
    Usage: node preview/shot.mjs [width] [height] [zoom]
    With zoom (e.g. 2), the device pixel ratio goes up and only the left 60 % x middle of the picture is kept:
    the sleigh and the first reindeer, to look at the details.
*/

const width = Number(process.argv[2] ?? 1600)
const height = Number(process.argv[3] ?? 900)
const zoom = Number(process.argv[4] ?? 1)
const cases = [
    { name: 'gallery', query: 'gallery=1', full: true },
    { name: 'flying', query: 'ns=1&pods=10&t=1200' },
    { name: 'worried', query: 'ns=4&pods=20&broken=2&t=2400' },
    { name: 'smoking', query: 'ns=2&pods=12&broken=4&t=3300' },
    { name: 'crashed', query: 'ns=3&pods=10&broken=6&t=4100' },
    { name: 'merged', query: 'ns=16&pods=6&broken=2&bad=3&health=92&t=1700' },
    { name: 'hits-flying', query: 'ns=3&pods=10&broken=2&t=1200&hits=1' },
    { name: 'hits-crashed', query: 'ns=3&pods=10&broken=6&t=4100&hits=1' },
]

const root = path.join(os.homedir(), '.cache', 'ms-playwright')
const shell = fs.readdirSync(root).filter(d => d.startsWith('chromium_headless_shell-')).sort().pop()
const executablePath = path.join(root, shell, 'chrome-headless-shell-linux64', 'chrome-headless-shell')

const out = path.resolve('preview/out/shots')
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath })
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: zoom })
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
for (const c of cases) {
    await page.goto(`file://${path.resolve('preview/out/index.html')}?ui=0&${c.query}`)
    await page.waitForTimeout(900)
    const file = path.join(out, `${c.name}-${width}x${height}${zoom > 1 ? `-zoom${zoom}` : ''}.png`)
    const clip = zoom > 1 && !c.full ? { x: width * 0.12, y: height * 0.2, width: width * 0.6, height: height * 0.62 } : undefined
    await page.screenshot({ path: file, clip, fullPage: Boolean(c.full) })
    console.log(file)
}
await browser.close()
if (errors.length) {
    console.error('Page errors:\n' + errors.join('\n'))
    process.exit(1)
}
