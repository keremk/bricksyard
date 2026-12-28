import { defineConfig, triggers } from 'cf/config';

// Each host has its own static deployment. Only the apex serves the application.
export default defineConfig(({ mode }) => {
  if (mode && mode !== 'production' && mode !== 'www') throw new Error('Unknown deployment mode');
  const redirect = mode === 'www';
  return {
    worker: {
      name: redirect ? 'bricksyard-www' : 'bricksyard',
      compatibilityDate: '2026-12-28',
      domains: [redirect ? 'www.bricksyard.app' : 'bricksyard.app'],
      // The HTTP-only route takes precedence over the app's custom domain.
      // This keeps browser saves on the single HTTPS origin.
      triggers: redirect
        ? [triggers.fetch({ pattern: 'http://bricksyard.app/*', zone: 'bricksyard.app' })]
        : [],
      workersDev: false,
      previewUrls: false,
      // The app uses query strings. Missing files must return a real 404.
      assets: { notFoundHandling: 'none' },
      observability: {
        enabled: true,
        redactQueryString: true,
        headSamplingRate: 0.1,
        traces: { enabled: true, headSamplingRate: 0.1 },
      },
    },
  };
});
