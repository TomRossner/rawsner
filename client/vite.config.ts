import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import app from '../package.json'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(app.version),
    __APP_AUTHOR__: JSON.stringify(app.author),
    __CHANGELOG__: JSON.stringify(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')),
  },
})
