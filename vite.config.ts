import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
// Vercel injects the commit of the deployment at build time
const sha = (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7)

// https://vite.dev/config/
export default defineConfig({
  // CSP yalnızca dosyadan yüklenen yazı tipine izin verir; CSS'e gömülen engellenir
  build: { assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined) },
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_SHA__: JSON.stringify(sha),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
