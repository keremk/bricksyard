// The name of a built file changes with its contents, so browsers may keep one for a year.
// Name every file in _headers. A rule for /assets/* also reaches missing files, and while a
// release spreads, a new page can ask a location that still has the previous one:
// https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const lasting = 'public, max-age=31536000, immutable';
const source = resolve(import.meta.dirname, '../public/_headers');

export function rules(base, files) {
  const text = [
    base.trimEnd(),
    ...files.toSorted().map((file) => `/${file}\n  ! Cache-Control\n  Cache-Control: ${lasting}`),
  ].join('\n\n');
  // Cloudflare reads at most 100 rules.
  const count = text.split('\n').filter((line) => /^[^\s#]/.test(line)).length;
  if (count > 100) throw Error('_headers has ' + count + ' rules. Cloudflare allows 100.');
  return text + '\n';
}

export function headers() {
  return {
    name: 'asset-headers',
    apply: 'build',
    async writeBundle({ dir }, bundle) {
      const files = Object.keys(bundle).filter((file) => file.startsWith('assets/'));
      await writeFile(resolve(dir, '_headers'), rules(await readFile(source, 'utf8'), files));
    },
  };
}
