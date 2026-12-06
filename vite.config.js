import { rm } from 'node:fs/promises'
import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// When the models are loaded from Cloudflare, leave their copy out of the finished build.
// Only the build output is touched, never public/models.
function skipHostedModels() {
  let config
  return {
    name: 'skip-hosted-models',
    apply: 'build',
    configResolved(c) {
      config = c
    },
    async closeBundle() {
      await rm(path.resolve(config.root, config.build.outDir, 'models'), { recursive: true, force: true })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return { plugins: [react(), env.VITE_ASSET_URL && skipHostedModels()] }
})
