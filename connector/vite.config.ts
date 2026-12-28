import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
// @ts-expect-error A plain script without types
import { card } from '../tools/card.mjs';

export default defineConfig({
  root: import.meta.dirname,
  publicDir: false,
  // Not the app's folder, which would make the two servers undo each other's work.
  cacheDir: '../node_modules/.vite-connector',
  server: {
    host: '127.0.0.1', port: 5193, strictPort: true,
    watch: {usePolling: true, interval: 800, ignored: ['**/.local/**','**/.cloudflare/**','**/.wrangler/**','**/output/**']},
  },
  plugins: [card(), cloudflare({ inspectorPort: false })],
});
