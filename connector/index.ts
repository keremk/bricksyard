import { createMcpHandler, McpServer, originValidationResponse } from '@modelcontextprotocol/server';
import { brickQuote } from './brick-quote.ts';
import { brickCheckout } from './brick-checkout.ts';
import { legoListings } from './lego-listings.ts';
import { legoPath } from '../src/build/lego-check.ts';
import { quotePath,checkoutPath } from '../src/build/brick-quote.ts';
import { instructions } from './guide.ts';
import { create, register, type Env, type Rooms } from './tools.ts';
import { parse } from '../src/project/parse.ts';

export { Room } from './room.ts';
export { Meter } from './meter.ts';

const hosts = ['bricksyard.app', 'localhost', '127.0.0.1'];
const local = (url: URL) => url.hostname === 'localhost' || url.hostname === '127.0.0.1';
const plain = (text: string, status: number, headers = {}) =>
  new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...headers } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const rooms = ctx.exports as unknown as Rooms;
    if (!hosts.includes(url.hostname)) return plain('Not found', 404);

    const address = request.headers.get('CF-Connecting-IP') ?? 'local';
    const site = local(url) ? 'http://127.0.0.1:5191' : 'https://bricksyard.app';

    // The app's page follows its draft here. Other websites can't.
    const draft = /^\/connect\/([a-z\d-]{3,64})$/.exec(url.pathname);
    if (draft) {
      const origin = request.headers.get('Origin');
      const allowed = origin === site || (local(url) && /^http:\/\/(127\.0\.0\.1|localhost):(5191|5192)$/.test(origin ?? ''));
      if (!allowed) return plain('Forbidden', 403);
      if (url.pathname === legoPath) {
        return legoListings(request, async () => (await env.NEW.limit({ key: 'lego:' + address })).success, fetch);
      }
      const mode = env.BRICK_CHECKOUT === 'live' ? 'live' : 'simulation';
      if (url.pathname === checkoutPath) {
        return brickCheckout(request, async () => (await env.NEW.limit({ key: 'checkout:' + address })).success, mode, fetch);
      }
      if (url.pathname === quotePath) {
        return brickQuote(request, async () => (await env.NEW.limit({ key: 'quote:' + address })).success, fetch, mode);
      }
      if (draft[1] === 'fork' && request.method === 'POST') {
        // Only a deliberate "Create private copy" in the website can start from
        // a browser project. No local inventory, history or other projects.
        if (!request.headers.get('Content-Type')?.startsWith('application/json')) return plain('Expected JSON',415);
        const bytes=Number(request.headers.get('Content-Length')??'0');
        if (!bytes || bytes>1_300_000) return plain('Invalid project size',413);
        if (!(await env.CALLS.limit({key:'fork:'+address})).success) return plain('Too many requests',429);
        try {
          const input=await request.json<{source?:unknown;target?:number;policy?:string;handoff?:boolean}>();
          // A tab opened before this feature sends the project as the whole body.
          const seed=parse(input.source??input);
          const target=input.source?input.target:seed.target;
          const rule=input.source?input.policy:seed.limit?'at-most':'about';
          if(!Number.isSafeInteger(target)||!target||target<1||target>10_000||
            rule!=='exact'&&rule!=='at-most'&&rule!=='about')return plain('Check the new piece target.',400);
          const info=await create({env,rooms,site,address,agent:''},seed.name,target,rule,seed,input.handoff===true);
          return Response.json(info,{headers:{'Cache-Control':'no-store'}});
        } catch { return plain('Unable to start a private copy. Check the project and try again later.',400) }
      }
      if (request.headers.get('Upgrade') !== 'websocket') return plain('Expected a WebSocket', 426);
      if (!(await env.CALLS.limit({ key: 'app:' + draft[1] + address })).success) return plain('Too many requests', 429);
      return rooms.Room.getByName(draft[1]).fetch(request);
    }

    if (url.pathname !== '/mcp') return plain('Not found', 404);
    const refused = originValidationResponse(request, [...hosts, 'claude.ai', 'chatgpt.com', 'chat.openai.com']);
    if (refused) return refused;
    if (request.method === 'GET' && !request.headers.get('Accept')?.includes('text/event-stream'))
      return plain(
        'This is the Bricks Yard connector for AI apps. Add this address as a connector in Claude, ChatGPT or Codex. Instructions: https://bricksyard.app/?design',
        200,
      );
    const handler = createMcpHandler(
      () => {
        const server = new McpServer(
          { name: 'bricks-yard', title: 'Bricks Yard', version: '1.0.0', websiteUrl: 'https://bricksyard.app/' },
          { instructions },
        );
        register(server, {
          env,
          rooms,
          site,
          address,
          agent: request.headers.get('User-Agent') ?? '',
        });
        return server;
      },
      {
        maxRequestBodySize: 600_000,
        // Whatever looks like a key stays out of the log.
        onerror: (error) => console.error(error.name, error.message.slice(0, 200).replace(/[\w-]{20,}/g, '…')),
      },
    );
    return handler.fetch(request);
  },
} satisfies ExportedHandler<Env>;
