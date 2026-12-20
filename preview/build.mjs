import esbuild from 'esbuild'
import fs from 'fs'

// Bundles the scene preview into preview/out (not published, gitignored).
fs.mkdirSync('preview/out', { recursive: true })
await esbuild.build({
    entryPoints: ['preview/main.ts'],
    bundle: true,
    format: 'iife',
    outfile: 'preview/out/main.js',
    target: 'es2020',
})
fs.copyFileSync('preview/index.html', 'preview/out/index.html')
console.log('Preview built: preview/out/index.html')
