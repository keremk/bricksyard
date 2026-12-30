// @ts-expect-error The same Vite plugin builds the single-file edition.
import { box } from './tools/box.mjs'
// @ts-expect-error A plain module, shared with the deploy check.
import { headers } from './tools/headers.mjs'
import { defineConfig } from 'vite';
import type { IncomingMessage } from 'node:http';

// Only this site's own pages may reach the public connector through this server,
// and none of the browser's credentials go along.
const site='https://bricksyard.app';
function ours({headers}:IncomingMessage){
  if(!/^http:\/\/(localhost|127\.0\.0\.1):5191$/.test(headers.origin??''))return false;
  delete headers.cookie;
  delete headers.authorization;
  delete headers.referer;
  headers.origin=site;
  return true;
}

export default defineConfig({
  base: './', plugins:[box(),headers()],
  server: {
    host: '127.0.0.1', port: 5191, strictPort: true,
    // Project files may be edited through another process. Pick up changes
    // even when native filesystem events are unavailable in the preview.
    watch: {usePolling: true, interval: 800, ignored: ['**/.local/**', '**/output/**', '**/docs/**']},
    hmr:false,
    proxy:{
      // A copy meant for a cloud chat must live on the same connector as the
      // chat. Keep the local MCP endpoint available for development and tests.
      '^/connect/fork[?]cloud$':{
        target:site,changeOrigin:true,rewrite:()=>'/connect/fork',
        bypass(req){
          if(req.method!=='POST'||req.headers['content-type']!=='application/json'||!ours(req))return false
        }
      },
      // The live page of such a copy
      '^/connect/[a-z0-9-]{3,64}[?]cloud$':{
        target:site,changeOrigin:true,ws:true,rewrite:path=>path.replace('?cloud',''),
        bypass(req){
          if(req.headers.upgrade?.toLowerCase()!=='websocket'||!ours(req))return false
        }
      },
      '/connect/brick-quote':'http://127.0.0.1:5193',
      '/connect/lego-listings':'http://127.0.0.1:5193',
      '/connect/fork':'http://127.0.0.1:5193'
    },
  },
  // Pages load these on demand. Preparing one late would make Vite reload the page.
  optimizeDeps: {
    include: [
      '@ui-sdk/web/checkbox',
      '@ui-sdk/web/dialog',
      '@ui-sdk/web/menu',
      '@ui-sdk/web/popover',
      '@ui-sdk/web/select',
      '@ui-sdk/web/slider',
      'posthog-js/dist/module.slim.no-external',
      'three',
      'three/addons/controls/OrbitControls.js',
      'three/addons/geometries/RoundedBoxGeometry.js',
      'three/addons/utils/BufferGeometryUtils.js',
    ],
  },
  build: {
    // The release check needs the chunks loaded on demand as well as the entry point.
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core.js')) return 'three-core';
          if (id.includes('/three/build/three.module.js') || id.includes('/three/examples/jsm/'))
            return 'three-webgl';
          if (id.includes('/posthog-js/')) return 'posthog';
        },
      },
    },
  },
});
