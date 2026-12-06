import { DefaultLoadingManager } from 'three'

// Where the 3D models and billboard pictures (/models/...) are loaded from.
// VITE_ASSET_URL is set in .env.production, so the built game uses Cloudflare R2.
// Without it (npm run dev) they come from public/models on this computer.
const BASE = (import.meta.env.VITE_ASSET_URL || '').replace(/\/+$/, '')

if (BASE) {
  DefaultLoadingManager.setURLModifier((url) => (url.startsWith('/models/') ? BASE + url : url))
}
