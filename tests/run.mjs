// Unit test runner for the santacrash plugin.
//
// Bundles tests/**/*.test.ts with esbuild (TS -> ESM node20) into tests/.out and runs them with the native
// `node --test` runner. The tests import straight from ../src (the real code, not the dist).
//
//   npm test              -> the whole suite
//   COVERAGE=1 npm test   -> with c8 coverage, mapped back to src/
import esbuild from 'esbuild'
import { readdirSync, mkdirSync, rmSync } from 'fs'
import { execFileSync } from 'child_process'
import path from 'path'

const TEST_DIR = 'tests'
const OUT_DIR = 'tests/.out'

const entries = readdirSync(TEST_DIR, { recursive: true })
    .map(String)
    .filter(f => f.endsWith('.test.ts'))
    .map(f => path.join(TEST_DIR, f))

if (entries.length === 0) { console.log('No tests (tests/**/*.test.ts).'); process.exit(0) }

rmSync(OUT_DIR, { recursive: true, force: true })
mkdirSync(OUT_DIR, { recursive: true })

/*
    The front's UI libraries are replaced by a stub (the metrics plugin's pattern). The front tests exercise the
    channel's LOGIC (processChannelMessage), never a render; loading the real MUI in node asks for its styling
    engine (@emotion), which the plugin does not have because in Kwirth MUI comes from the core.
    The stub answers any named import with a function that renders nothing.
*/
const UI_LIBRARIES = /^(react|@mui\/material|@mui\/icons-material)(\/.*)?$/
const uiStubs = {
    name: 'ui-stubs',
    setup(build) {
        build.onResolve({ filter: UI_LIBRARIES }, (args) => ({ path: args.path, namespace: 'ui-stub' }))
        build.onLoad({ filter: /.*/, namespace: 'ui-stub' }, () => ({
            contents: 'const nothing = () => null; module.exports = new Proxy(nothing, { get: (_, key) => key === "__esModule" ? false : nothing })',
            loader: 'js',
        }))
    },
}

await esbuild.build({
    entryPoints: entries,
    bundle: true, format: 'esm', platform: 'node', target: 'node20',
    outdir: OUT_DIR, outbase: TEST_DIR, outExtension: { '.js': '.mjs' },
    sourcemap: process.env.COVERAGE ? 'inline' : false,
    external: [
        'express',
        '@kwirthmagnify/kwirth-common',
        '@kwirthmagnify/kwirth-common-back'
        // kwirth-common-front is bundled on purpose: it imports MUI itself, and only bundled do those
        // imports go through the stub above.
    ],
    plugins: [uiStubs],
    // kwirth-common-front is CommonJS and requires kwirth-common (external): an ESM bundle needs a real require for that
    banner: { js: "import { createRequire as __createRequire } from 'module'; const require = __createRequire(import.meta.url);" },
    // COVERAGE=1 -> no tree-shaking: a function no test imports must stay in the bundle to count as uncovered
    treeShaking: !process.env.COVERAGE,
    loader: { '.ts': 'ts', '.tsx': 'tsx', '.ttf': 'dataurl', '.svg': 'dataurl' },
})

const bundled = readdirSync(OUT_DIR, { recursive: true }).map(String)
    .filter(f => f.endsWith('.mjs')).map(f => path.join(OUT_DIR, f))
// c8, never Node's own coverage: over esbuild bundles Node's figures are wrong both with and without source maps.
const covArgs = process.env.COVERAGE ? ['node_modules/c8/bin/c8.js', '--reporter=text', '--exclude-after-remap', '--exclude=tests/**', '--exclude=**/node_modules/**', `--temp-directory=${OUT_DIR}/c8`, process.execPath] : []
try { execFileSync(process.execPath, [...covArgs, '--test', ...bundled], { stdio: 'inherit' }) }
catch { process.exit(1) }
