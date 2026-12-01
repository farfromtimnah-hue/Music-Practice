import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { buildSw } from './src/sw/swSource.js'

// GitHub Pages serves this app from /Music-Practice/; Cloudflare Pages serves it from
// the domain root. CF_PAGES is set automatically by Cloudflare's build environment.
const BASE = process.env.CF_PAGES ? '/' : '/Music-Practice/'

// Files in public/ that are saved on the device with the app shell, so the
// sign in screen, the menu's still picture and the seated room all show with
// no connection. The films are not in this list: they always come from the network.
const PUBLIC_SAVED = [
  'manifest.webmanifest', 'favicon.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
  'immersive/outside.jpg', 'immersive/menu-still.jpg', 'immersive/seated-all-up.png',
]

// Emits sw.js at build time with the exact list of built files, so the whole
// app shell (and library.json, which is bundled into the JS) is saved on
// install. The service worker itself is in src/sw/swSource.js. No extra
// dependency; the dev server is unaffected.
// It runs after Vite's own steps (enforce: 'post'), because Vite drops some
// empty files late, and a list that names a file that was never written
// stops the service worker from installing at all.
const songbookPwa = () => ({
  name: 'songbook-pwa',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const built = Object.keys(bundle).filter((f) => f !== 'sw.js').map((f) => BASE + f)
    const shell = ['', 'index.html', ...PUBLIC_SAVED].map((f) => BASE + f)
    const precache = [...new Set([...shell, ...built])]
    // The hash covers the content too, so a change inside a file with the same name is still a new version.
    const hash = createHash('sha1').update(precache.join('\n'))
    for (const f of Object.keys(bundle).sort()) {
      const part = bundle[f]
      hash.update(f).update(part.type === 'chunk' ? part.code : part.source)
    }
    const version = hash.digest('hex').slice(0, 10)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: buildSw({ version, base: BASE, precache }) })
  },
})

export default defineConfig({
  plugins: [react(), songbookPwa()],
  base: BASE,
})
