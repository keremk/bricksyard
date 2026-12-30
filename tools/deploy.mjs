// Run from the repository root with pnpm deploy:production, deploy:connector or deploy:www.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep, resolve } from 'node:path';
import { parseArgs, parseEnv } from 'node:util';
import { rules } from './headers.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'dry-run': { type: 'boolean' } },
});
const dryRun = values['dry-run'];
const [task, version] = positionals;
const domain = 'bricksyard.app';
const www = task === 'www',
  connector = task === 'connector' || task === 'rollback-connector';
const host = www ? 'www.' + domain : domain;
const worker = www ? 'bricksyard-www' : connector ? 'bricksyard-connect' : 'bricksyard';
// The connector's config, build and package are in its own folder.
const cwd = connector ? 'connector' : '.';
const read = (file) => readFileSync(file, 'utf8');
const cf = resolve('node_modules/cf/bin/cf');
let zoneId;

function run(command, args, env = process.env, cwd = '.') {
  const result = spawnSync(command, args, { stdio: 'inherit', env, cwd });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Load deploy credentials only after building. Never pass a token as a CLI
// argument or upload it as a Worker secret. cf's own login works by default.
function credentials() {
  const local = existsSync('.deploy.vars') ? parseEnv(read('.deploy.vars')) : {};
  const env = { ...process.env };
  const wrangler = env.BRICKSYARD_WRANGLER || local.BRICKSYARD_WRANGLER;
  if (!env.CLOUDFLARE_API_TOKEN && wrangler) {
    // An existing Wrangler session can supply a short-lived access token.
    const auth = spawnSync(wrangler, ['auth', 'token', '--json'], { encoding: 'utf8', env });
    let token;
    try {
      if (auth.status === 0) token = JSON.parse(auth.stdout).token;
    } catch {
      // The response contains credentials and must never appear in errors.
    }
    if (!token) throw Error('Check BRICKSYARD_WRANGLER and its Cloudflare login.');
    env.CLOUDFLARE_API_TOKEN = token;
  }
  const zones = JSON.parse(
    execFileSync(cf, ['zones', 'list', '--name', domain], {
      encoding: 'utf8',
      env,
    }),
  );
  const zone = zones.find((z) => z.name === domain && z.status === 'active');
  if (!zone?.account?.id) throw Error('The active bricksyard.app zone is unavailable to this login.');
  if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_ACCOUNT_ID !== zone.account.id)
    throw Error('The selected Cloudflare account does not own bricksyard.app.');
  env.CLOUDFLARE_ACCOUNT_ID = zone.account.id;
  zoneId = zone.id;
  return env;
}

function checkPackage() {
  const root = join(cwd, '.cloudflare/output/v1/workers/default');
  const config = JSON.parse(read(root + '/worker.config.json'));
  const routes = www ? ['http://' + domain + '/*'] : connector ? [domain + '/mcp', domain + '/connect/*'] : [];
  assert.equal(config.name, worker);
  assert.deepEqual(config.domains ?? [], connector ? [] : [host]);
  assert.deepEqual(
    config.triggers ?? [],
    routes.map((pattern) => ({ type: 'fetch', pattern, zone: domain })),
  );
  assert.equal(config.workersDev, false);
  assert.equal(config.previewUrls, false);
  if (connector) {
    // It keeps drafts and counts in Durable Objects, and nothing else on the account.
    const kinds = Object.fromEntries(
      Object.entries({ ...config.env, ...config.exports }).map(([name, { type }]) => [name, type]),
    );
    assert.deepEqual(kinds, {
      CALLS: 'rate-limit',
      NEW: 'rate-limit',
      Room: 'durable-object',
      Meter: 'durable-object',
    });
    assert.ok(config.limits.cpuMs <= 15_000);
    assert.deepEqual(readdirSync(root).sort(), ['bundle', 'worker.config.json']);
    // Cloudflare keeps the source map to itself, for readable errors in the logs.
    assert.deepEqual(readdirSync(root + '/bundle').sort(), ['index.js', 'index.js.map']);
    console.log('Verified package for https://' + routes.join(' and https://'));
    return;
  }
  const assets = root + '/assets/';
  const files = readdirSync(assets, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => relative(assets, join(entry.parentPath, entry.name)).split(sep).join('/'));
  if (www) {
    assert.deepEqual(files, ['_redirects']);
    assert.equal(read(assets + '_redirects').trim(), '/* https://' + domain + '/:splat 301');
  } else {
    const html = read(assets + 'index.html');
    assert.ok(html.includes('rel="canonical" href="https://' + domain + '/"'));
    const allowed = /^(index\.html|_headers|box\.html|theme\.js|mark\.svg|ldraw-credits\.txt|third-party\.txt|brickyard\.html|parts-\d+\.webp|(?:molds|inspect)\.bin|assets\/[\w.-]+\.(?:js|css|woff2|webp|jpg)|porto-lume\.jpg|\.assetsignore)$/;
    for (const file of files) assert.ok(allowed.test(file), 'Unexpected public file: '+file);
    for (const file of ['_headers','box.html','theme.js','molds.bin','inspect.bin','brickyard.html']) assert.ok(files.includes(file),file);
    const built = files.filter((file) => file.startsWith('assets/'));
    assert.equal(read(assets + '_headers'), rules(read('public/_headers'), built));
    const manifest = JSON.parse(read('dist/.vite/manifest.json'));
    for (const chunk of Object.values(manifest)) assert.ok(files.includes(chunk.file),chunk.file);
  }
  console.log('Verified package for https://' + host);
}

async function preflight(env) {
  console.log('Active Cloudflare zone confirmed for '+domain);
  async function get(path) {
    if (!env.CLOUDFLARE_API_TOKEN) return null;
    const r = await fetch('https://api.cloudflare.com/client/v4/'+path, {
      headers: {authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN}
    });
    if (r.status===403 || r.status===401) return null;
    if (!r.ok) throw Error('Could not inspect '+path.split('/').slice(2,4).join('/')+' ('+r.status+')');
    return (await r.json()).result;
  }
  const account='accounts/'+env.CLOUDFLARE_ACCOUNT_ID;
  const zone='zones/'+zoneId;
  const routes=await get(zone+'/workers/routes');
  const domains=await get(account+'/workers/domains?zone_id='+zoneId);
  const scripts=await get(account+'/workers/scripts');
  const subset=scripts?.filter(x=>['bricksyard','bricksyard-connect','bricksyard-www'].includes(x.id)).map(x=>x.id);
  console.log('Workers with target names', subset ?? 'listing unavailable');
  console.log('Routes',routes?.map(r=>[r.pattern,r.script]) ?? 'listing unavailable');
  console.log('Custom domains',domains?.filter(d=>d.hostname.endsWith(domain)).map(r=>[r.hostname,r.service]) ?? 'listing unavailable');
  for(const name of [domain,'www.'+domain]) {
    const records=await get(zone+'/dns_records?name='+name);
    console.log(name,records?.map(r=>r.type) ?? 'DNS listing unavailable');
  }
}

if (task === 'check') {
  await preflight(credentials());
} else if (task === 'rollback' || task === 'rollback-connector') {
  if (positionals.length !== 2 || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(version))
    throw Error('Use pnpm rollback:production or rollback:connector <previous-version-uuid> [--dry-run]');
  run(
    cf,
    [
      'workers',
      'deployments',
      'create',
      '--worker',
      worker,
      '--strategy',
      'percentage',
      '--versions',
      JSON.stringify([{ version_id: version, percentage: 100 }]),
      ...(dryRun ? ['--dry-run'] : []),
    ],
    dryRun ? process.env : credentials(),
  );
} else {
  if (positionals.length !== 1 || !['production', 'connector', 'www'].includes(task))
    throw Error('Choose production, connector or www, optionally followed by --dry-run.');
  if (task === 'production') run('pnpm', ['build']);
  if (connector) run('pnpm', ['build:connector']);
  run(
    cf,
    connector
      ? ['deploy', '--prebuilt', '--dry-run']
      : ['deploy', www ? './deploy/www' : './dist', '--mode', task, '--dry-run'],
    process.env,
    cwd,
  );
  checkPackage();
  if (!dryRun) {
    const message = 'Bricks Yard ' + task + ' ' + new Date().toISOString();
    run(cf, ['deploy', '--prebuilt', '--message', message], credentials(), cwd);
  }
}
