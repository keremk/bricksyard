// @ts-expect-error The same Vite plugin builds the single-file edition.
import { box } from './tools/box.mjs'
import { defineConfig } from 'vite';

export default defineConfig({
  base: './', plugins:[box()],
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
        target:'https://bricksyard.app',changeOrigin:true,rewrite:()=>'/connect/fork',
        bypass(req){
          if(req.method!=='POST'||!/^http:\/\/(localhost|127\.0\.0\.1):5191$/.test(req.headers.origin??'')||
            req.headers['content-type']!=='application/json')return false
          delete req.headers.cookie
          delete req.headers.authorization
          delete req.headers.referer
          req.headers.origin='https://bricksyard.app'
        }
      },
      '/connect/brick-checkout':'http://127.0.0.1:5193',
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
        },
      },
    },
  },
});
