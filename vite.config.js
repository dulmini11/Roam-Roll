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

// Chat apps only show the link picture if its address is complete. Vercel gives the site's address
// while building; anywhere else set SITE_URL, for example https://my-game.example
function shareLinks(env) {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const site = (env.SITE_URL || (host ? `https://${host}` : '')).replace(/\/$/, '')
  return {
    name: 'share-links',
    apply: 'build',
    transformIndexHtml: (html) =>
      site
        ? html
            .replace('content="/share.jpg"', `content="${site}/share.jpg"`)
            .replace('<meta property="og:type"', `<meta property="og:url" content="${site}/" />\n    <meta property="og:type"`)
        : html,
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'SITE_'])
  return { plugins: [react(), shareLinks(env), env.VITE_ASSET_URL && skipHostedModels()] }
})
