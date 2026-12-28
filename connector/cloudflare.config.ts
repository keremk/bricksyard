import { bindings, defineConfig, exports, triggers } from 'cf/config';
import * as entrypoint from './index.ts' with { type: 'cf-worker' };

// The design connector. It has its own Worker, so the website stays a set of static files.
// Its routes take precedence over the website's custom domain.
export default defineConfig({
  worker: {
    name: 'bricksyard-connect',
    entrypoint,
    compatibilityDate: '2026-12-28',
    triggers: ['/mcp', '/connect/*'].map((path) =>
      triggers.fetch({ pattern: 'bricksyard.app' + path, zone: 'bricksyard.app' }),
    ),
    workersDev: false,
    previewUrls: false,
    env: {
      // Requests per minute and Cloudflare location. The daily limits are in limits.ts.
      CALLS: bindings.rateLimit({ namespace: '926401', simple: { limit: 90, period: 60 } }),
      NEW: bindings.rateLimit({ namespace: '926402', simple: { limit: 20, period: 60 } }),
    },
    exports: {
      Room: exports.durableObject({ storage: 'sqlite' }),
      Meter: exports.durableObject({ storage: 'sqlite' }),
    },
    // Bound work per request, including source checks.
    limits: { cpuMs: 15_000 },
    observability: {
      enabled: true,
      redactQueryString: true,
      headSamplingRate: 0.1,
      traces: { enabled: false },
    },
  },
});
