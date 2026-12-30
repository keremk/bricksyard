import { DurableObject } from 'cloudflare:workers';
import { fileName, budget, alike, errorSize, spending, type Verdict, type Head, type Layout, type Policy, type Ask, type Answer, type FromApp, type ToApp } from '../src/live/design.ts';
import type { Project } from '../src/project/format.ts';
import { checkSyntax } from './syntax.ts';
import type { Answers, Form } from './card/form.ts';
import {
  answerWait,
  day,
  earlier,
  greeting,
  keepDays,
  perDay,
  perMinute,
  pictureSize,
  returnWait,
  sockets,
  strangers,
  today,
} from './limits.ts';

interface Locks {
  // SHA-256 of the two keys. The design tool has one and the app has the other.
  tool: string;
  app: string;
  // The app's key follows from the tool's, so the tool can always give the owner their link.
  linked?: boolean;
  // Only until an agent claims the draft. The code itself never enters storage.
  handoff?: {key:string;salt:string;until:number};
}
interface Asked {
  form: Form;
  answers?: Answers;
}
interface Card {
  open: boolean;
  seen: number;
  // Whether the page is showing right now
  visible: boolean;
}
class Refusal extends Error {}
const refuse = (message: string): never => {
  throw new Refusal(message);
};
// A refusal is an answer for the design tool, so it returns as a value.
export type Reply<T> = T | { refused: string };
async function attempt<T>(work: () => T | Promise<T>): Promise<Reply<T>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Refusal) return { refused: error.message };
    throw error;
  }
}
export const digest = async (key: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
const same = (a: string, b: string) => {
  const [p, q] = [a, b].map((v) => new TextEncoder().encode(v));
  return p.byteLength === q.byteLength && crypto.subtle.timingSafeEqual(p, q);
};

// Bound all feedback from the owner's renderer and keep it tied to one request.
function reply(ask: Ask, value: unknown): Answer {
  if (value && typeof value === 'object') {
    if ('error' in value && typeof value.error === 'string') return {error:value.error.slice(0,errorSize)};
    if (ask.kind === 'look' && 'picture' in value && typeof value.picture === 'string' &&
        value.picture.startsWith('/9j/') && value.picture.length<=pictureSize && 'text' in value && typeof value.text==='string')
      return { picture:value.picture,text:value.text.slice(0,300) };
    if (ask.kind==='check' && 'report' in value && value.report && typeof value.report==='object') {
      const r=value.report as NonNullable<Head['checked']>['report'];
      if (typeof r.ok==='boolean' && Number.isSafeInteger(r.count) && Array.isArray(r.notes) &&
          r.notes.every(n=>typeof n==='string') && Array.isArray(r.sections) && JSON.stringify(r).length<=80_000)
        return {report:r};
    }
    if ((ask.kind==='parts'||ask.kind==='inspect') && 'rows' in value && Array.isArray(value.rows) &&
        value.rows.length<=ask.limit && 'total' in value && typeof value.total==='number' && JSON.stringify(value.rows).length<100_000)
      return {rows:value.rows,total:value.total};
  }
  return {error:'The preview returned incomplete feedback. Reload it and try again.'};
}

export interface Edit { find:string; replace:string }
// Every edit must point at one place, or a small change could land in the wrong wall.
export function change(text:string,edits:Edit[]) {
  edits.forEach(({find,replace},i)=>{
    const [before,...rest]=text.split(find);
    if(rest.length!==1)
      refuse('Edit '+(i+1)+(rest.length?' matches '+rest.length+' places. Include more of the surrounding code.':
        ' matches nothing. Copy the text exactly from read_assembly, including spaces.')+' No edit was saved.');
    text=before+replace+rest[0];
  });
  return text;
}

// One draft: its data, the app pages that show it, and the questions waiting for them.
export class Room extends DurableObject {
  private waiting = new Map<string, { ask: Ask; revision:number; done: (answer: Answer) => void }>();
  // When the last open page went away
  private left = 0;
  // Messages from each page in this minute
  private heard = new WeakMap<WebSocket, { minute: number; count: number }>();

  private get head() {
    return this.ctx.storage.kv.get<Head>('head');
  }
  // Every file operation appends one revision, including removal (null).
  // Only the newest entry for each name belongs to the scene.
  private table() {
    const { sql, kv } = this.ctx.storage;
    if (kv.get('edits')) return;
    sql.exec('CREATE TABLE IF NOT EXISTS edits (name TEXT NOT NULL, revision INTEGER NOT NULL, text TEXT, PRIMARY KEY (name, revision))');
    sql.exec(`CREATE VIEW IF NOT EXISTS current_files AS
      SELECT name, revision, text FROM edits
      WHERE (name, revision) IN (SELECT name, MAX(revision) FROM edits GROUP BY name)
      AND text IS NOT NULL`);
    kv.put('edits', true);
  }
  private files(names?: string[]) {
    if (names?.length === 0) return {};
    // Most writes change a single file. Avoid reading every assembly to send one update.
    const only = names?.length === 1;
    const rows = this.ctx.storage.sql
      .exec<{ name: string; text: string; revision: number }>(
        'SELECT name, text, revision FROM current_files' + (only ? ' WHERE name = ?' : ''),
        ...(only ? names : []),
      )
      .toArray();
    return Object.fromEntries(
      rows
        .filter((r) => !names || names.includes(r.name))
        .map(({ name, text, revision }) => [name, { text, revision }]),
    );
  }

  async create(id:string,title:string,locks:Locks,target:number,policy:Policy,seed?:Project,by?:Head['by']) {
    if (this.head) throw Error('This project already exists.');
    // A draft from the website waits until an agent claims it.
    const head:Head={id,title,target,policy,revision:0,phase:'brief',about:'Waiting for the first layout.',seeded:!!seed,
      by,joined:!locks.handoff};
    // The owner already has this set, so there is no layout to agree on first.
    if(seed)head.approved=0;
    else if(locks.handoff)head.untitled=true;
    this.table();
    const {kv}=this.ctx.storage;
    kv.put('locks',locks);
    kv.put('head',head);
    if(seed)kv.put('seed',seed);
    kv.put('changed',Date.now());
    await this.ctx.storage.setAlarm(Date.now()+keepDays*day);
  }
  async alarm() {
    const changed = this.ctx.storage.kv.get<number>('changed') ?? 0;
    const until = changed + keepDays * day;
    if (until > Date.now()) {
      if (this.ctx.storage.kv.get('cleanup')) {
        this.trimHistory();
        this.ctx.storage.kv.put('cleanup', false);
      }
      return this.ctx.storage.setAlarm(until);
    }
    for (const socket of this.ctx.getWebSockets()) socket.close(4004, 'This draft has expired.');
    await this.ctx.storage.deleteAll();
  }

  private prove(key: string) {
    const locks = this.ctx.storage.kv.get<Locks>('locks');
    if (!locks || !same(locks.tool, key))
      return refuse(
        'No project has this key. Copy the whole "project" value that open_project returned, or open a new one. Drafts are removed after ' +
          keepDays +
          ' days without a change.',
      );
    return this.head!;
  }
  private used() {
    const used = this.ctx.storage.kv.get<{ day: number; count: number }>('calls');
    return used?.day === today() ? used : { day: today(), count: 0 };
  }
  // Every tool call starts here. It proves the key and counts towards the daily limit.
  private enter(key: string) {
    const head = this.prove(key),
      used = this.used();
    if (used.count >= perDay.calls)
      return refuse('This project has reached its limit of ' + perDay.calls + ' calls today. Go on tomorrow.');
    this.ctx.storage.kv.put('calls', { ...used, count: used.count + 1 });
    return head;
  }
  private save(head: Head, files: string[] = []) {
    head.revision++;
    this.ctx.storage.kv.put('head', head);
    this.ctx.storage.kv.put('changed', Date.now());
    this.sendDraft(head, this.names(), files);
    return head;
  }
  private sendDraft(head: Head,names:[string,number][],changed:string[],to?:WebSocket,sendSeed=false) {
    const seed=sendSeed&&head.seeded?this.ctx.storage.kv.get<Project>('seed'):undefined;
    this.send({type:'draft',draft:head,files:this.files(changed),names,seed},to);
  }
  private names() {
    this.table();
    return this.ctx.storage.sql
      .exec<{ name: string; revision: number }>('SELECT name, revision FROM current_files ORDER BY name')
      .toArray()
      .map(({ name, revision }) => [name, revision] as [string, number]);
  }
  private base(head: Head, base?: number) {
    if (base !== undefined && base !== head.revision)
      refuse(
        `The project is at revision ${head.revision}, not ${base}. Something else changed it. Call get_status and look at the change first.`,
      );
  }
  private state(head: Head) {
    const cards = this.cards();
    return {
      draft: head,
      files: this.names(),
      app: cards.length ? (cards.some((c) => c.visible) ? 'open' : 'in the background') : 'closed',
      linked: !!this.ctx.storage.kv.get<Locks>('locks')?.linked,
      asked: this.ctx.storage.kv.get<Asked>('asked'),
    } as const;
  }

  read(key: string) {
    return attempt(()=>this.state(this.enter(key)));
  }
  // Check and consume in one synchronous operation, even if two tabs claim at once.
  claim(key:string,by?:Head['by']) {
    return attempt(()=>{
      const {kv}=this.ctx.storage;
      const locks=kv.get<Locks>('locks');
      const pass=locks?.handoff;
      if(!locks||!pass||pass.until<=Date.now()||!same(pass.key,key))
        return refuse('This one-time code is invalid, expired or already used. Use the project returned on first use, or ask the owner to choose Modify with AI again.');
      delete locks.handoff;
      kv.put('locks',locks);
      const head=this.head!;
      head.joined=true;
      if(by)head.by=by;
      kv.put('head',head);
      this.send({type:'joined',by});
      return {salt:pass.salt};
    });
  }
  // An assembly as it is now, or at an earlier revision.
  file(key: string, name: string, revision?: number) {
    return attempt(() => {
      this.enter(key);
      this.table();
      const now = this.files([name])[name];
      const before = this.ctx.storage.sql
        .exec<{ revision: number }>(
          'SELECT revision FROM edits WHERE name = ? AND text IS NOT NULL AND revision <> ? ORDER BY revision DESC',
          name,
          now?.revision ?? -1,
        )
        .toArray()
        .map((r) => r.revision);
      if (revision === undefined || revision === now?.revision) return { text: now?.text, earlier: before };
      if (!before.includes(revision))
        return refuse(
          `There is no ${name} from revision ${revision}. ` +
            (before.length ? 'Earlier versions: ' + before.join(', ') + '.' : 'It has no earlier versions.'),
        );
      const { text } = this.ctx.storage.sql
        .exec<{ text: string }>('SELECT text FROM edits WHERE name = ? AND revision = ?', name, revision)
        .one();
      return { text: text as string | undefined, earlier: before };
    });
  }
  // Questions for the owner, and what they answered in the form
  question(key: string, form: Omit<Form, 'number' | 'title'>) {
    return attempt(() => {
      const head = this.enter(key);
      const number = (this.ctx.storage.kv.get<Asked>('asked')?.form.number ?? 0) + 1;
      const asked: Asked = { form: { ...form, number, title: head.title } };
      this.ctx.storage.kv.put('asked', asked);
      return asked.form;
    });
  }
  answer(key: string, number: number, answers: Answers) {
    return attempt(() => {
      const head = this.enter(key),
        asked = this.ctx.storage.kv.get<Asked>('asked');
      if (asked?.form.number !== number) return refuse('There are newer questions further down in the chat.');
      this.ctx.storage.kv.put('asked', { ...asked, answers } satisfies Asked);
      return this.state(head);
    });
  }
  propose(key:string,layout:Layout,target?:number,policy?:Policy,base?:number,by?:Head['by'],title?:string) {
    return attempt(()=>{
      const head=this.enter(key);
      this.base(head,base);
      if(head.untitled){
        if(!title)return refuse('This set has no name yet. Send a short title with the layout.');
        head.title=title;
        delete head.untitled;
      }
      // A moved tower doesn't change the reference. Keep both lists until new ones arrive.
      head.layout={...layout,features:layout.features??head.layout?.features,sections:layout.sections??head.layout?.sections};
      if(by)head.by=by;
      head.target=target??head.target;
      head.policy=policy??head.policy;
      head.phase='layout';
      head.about=layout.summary;
      delete head.approved;
      delete head.checked;
      return this.state(this.save(head));
    });
  }
  begin(key:string,revision:number) {
    return attempt(()=>{
      const head=this.enter(key);
      if(head.approved===revision)return this.state(head);
      // An existing set is open for changes, unless a new layout still needs a yes.
      if(head.seeded&&head.approved!==undefined)return this.state(head);
      if(!head.layout||head.phase!=='layout')return refuse('Propose a layout and ask the owner to approve it first.');
      this.base(head,revision);
      head.approved=revision;
      head.phase='building';
      head.about='Layout approved. Preparing the build.';
      return this.state(this.save(head));
    });
  }
  finish(key:string,base:number,about:string,match:Verdict[]=[]) {
    return attempt(()=>{
      const head=this.enter(key);
      this.base(head,base);
      const r=head.checked?.report;
      if(head.phase!=='building'||head.checked?.revision!==base||!r?.ok||!r.count||r.groups!==1||r.weak!==0||!r.steps||
        (head.policy==='exact'&&r.count!==head.target)||(head.policy==='at-most'&&r.count>head.target))
        return refuse('Call check_build on this revision and resolve its findings before finishing.');
      // The server can't see the reference. It can make sure that somebody compared.
      const features=head.layout?.features??[];
      if(features.length){
        if(head.looked!==base)
          return refuse('Photograph the whole finished model once with look, from the reference camera if you saved one. Compare it with the reference, correct what you can, then finish.');
        const open=features.filter(f=>!match.some(m=>alike(m.feature,f.name))).map(f=>f.name);
        if(open.length)return refuse('Compare the model with the reference yourself and add a verdict to match for: '+open.join(', ')+'.');
        const silent=match.filter(m=>m.result!=='matched'&&!m.note).map(m=>m.feature);
        if(silent.length)return refuse('Add a short note on what differs and why for: '+silent.join(', ')+'.');
        head.match=match;
      }
      head.phase='finished';
      head.about=about;
      head.checked.revision++;
      return this.state(this.save(head));
    });
  }
  write(key:string,name:string,text:string|undefined,about:string,base?:number,restore?:number,edits?:Edit[]) {
    return attempt(()=>this.put(key,name,text,about,base,restore,edits));
  }
  private async put(key:string,name:string,text:string|undefined,about:string,base?:number,restore?:number,edits?:Edit[]) {
    const head=this.enter(key);
    this.base(head,base);
    if(head.approved===undefined||!(head.seeded||['building','finished'].includes(head.phase)))
      return refuse('Ask the owner to approve the latest layout in chat, then call start_build.');
    if(!fileName.test(name))return refuse('Use a name like 01-base.js or shared/trees.js.');
    this.table();
    if(restore!==undefined) {
      const row=this.ctx.storage.sql.exec<{text:string|null}>('SELECT text FROM edits WHERE name = ? AND revision = ?',name,restore).toArray()[0];
      if(!row?.text)return refuse('That version of this assembly is unavailable. Use read_assembly to see earlier revisions.');
      text=row.text;
    }
    if(edits){
      const now=this.files([name])[name];
      if(!now)return refuse('There is no assembly named '+name+' to edit. Send its text.');
      text=change(now.text,edits);
    }
    if(text!==undefined){
      this.checkSize(name,text);
      const error=checkSyntax(text);
      if(error)return refuse(error);
    }else if(!this.files([name])[name])return refuse('There is no assembly named '+name+'.');
    const { sql, kv } = this.ctx.storage;
    sql.exec('INSERT INTO edits (name, revision, text) VALUES (?, ?, ?)', name, head.revision + 1, text ?? null);
    head.phase='building';
    head.about=about;
    delete head.checked;
    delete head.match;
    const state = this.state(this.save(head, text === undefined ? [] : [name]));
    // Retention runs independently of the tool call. One alarm covers a day of edits.
    if (!kv.get('cleanup')) {
      kv.put('cleanup', true);
      await this.ctx.storage.setAlarm(Date.now() + day);
    }
    return state;
  }
  private checkSize(name: string, text: string) {
    const other = this.ctx.storage.sql
      .exec<{ count: number; size: number }>(
        "SELECT COUNT(*) AS count, COALESCE(SUM(LENGTH(text)), 0) AS size FROM current_files WHERE name <> ?",
        name,
      )
      .one();
    if (text.length > budget.each || other.size + text.length > budget.total || other.count >= budget.files)
      return refuse(
        text.length > budget.each
          ? `This file is too long. One file may have ${budget.each} characters, and it has ${text.length}. Move part of it to a file in shared/.`
          : other.count >= budget.files
            ? `The project has ${budget.files} files, and that is the most. Join helpers into one file in shared/, or delete one.`
            : `The project's files may have ${budget.total} characters together, and with this one they would have ${other.size + text.length}.`,
      );
  }
  private trimHistory() {
    const { sql } = this.ctx.storage;
    const versions = new Map<string, number>();
    let size = 0;
    for (const old of sql
      .exec<{ name: string; revision: number; size: number | null }>(
        `SELECT name, revision, LENGTH(text) AS size FROM edits
         WHERE (name, revision) NOT IN (SELECT name, MAX(revision) FROM edits GROUP BY name)
         ORDER BY revision DESC`,
      )
      .toArray()) {
      // A newer revision has superseded this removal. The latest removal
      // stays in place, so cleanup can never bring a removed file back.
      if (old.size === null) {
        sql.exec('DELETE FROM edits WHERE name = ? AND revision = ?', old.name, old.revision);
        continue;
      }
      const count = (versions.get(old.name) ?? 0) + 1;
      versions.set(old.name, count);
      size += old.size;
      if (count > earlier.versions || size > earlier.total)
        sql.exec('DELETE FROM edits WHERE name = ? AND revision = ?', old.name, old.revision);
    }
  }

  // Have an open page do something that needs the renderer.
  ask(key: string, ask: Ask) {
    return attempt(() => this.request(ask, this.enter(key).revision));
  }
  private async request(ask: Ask, revision: number, retry = true): Promise<Answer> {
    // A page that is loading a new version comes back by itself.
    const open = this.cards().length > 0;
    if (!open && Date.now() - this.left > returnWait) return { error: 'closed' };
    const id = crypto.randomUUID();
    const answer = await new Promise<Answer>((resolve) => {
      const timer = setTimeout(
        () => done({ error: this.cards().length || Date.now() - this.left <= returnWait ? 'timeout' : 'closed' }),
        answerWait,
      );
      const done = (value: Answer) => {
        clearTimeout(timer);
        this.waiting.delete(id);
        resolve(value);
      };
      this.waiting.set(id, { ask, revision, done });
      this.send({ type: 'ask', id, ask, revision }, 'one');
    });
    const head = this.head;
    if (!head) return { error: 'closed' };
    // A reply from the previous view cannot certify the new files. Reissue it
    // with a fresh ID once, without charging the agent for a second tool call.
    if (head.revision !== revision)
      return retry
        ? this.request(ask, head.revision, false)
        : { error: 'The model is still changing. Try again after the last edit.' };
    // A cutaway shows only a part, so it can't stand for a look at the whole.
    if (ask.kind==='look' && 'picture' in answer && !ask.below && !ask.sections && head.looked!==revision){
      head.looked=revision;
      this.ctx.storage.kv.put('head', head);
    }
    if (ask.kind==='check' && 'report' in answer && head.layout?.sections?.length)
      answer.budget=spending(answer.report,head.layout.sections);
    if (ask.kind==='check' && head.phase==='building'){
      if('report' in answer)head.checked={revision,report:answer.report};
      else delete head.checked;
      this.ctx.storage.kv.put('head', head);
    }
    return answer;
  }

  // ---- The app
  private cards() {
    return this.ctx
      .getWebSockets()
      .map((s) => s.deserializeAttachment() as Card | null)
      .filter((c): c is Card => !!c?.open);
  }
  private send(message: ToApp, to?: 'one' | WebSocket) {
    const text = JSON.stringify(message);
    const ready = (to && to !== 'one' ? [to] : this.ctx.getWebSockets())
      .map((socket) => ({ socket, card: socket.deserializeAttachment() as Card | null }))
      .filter(({ card }) => card?.open)
      // A page that is showing draws faster than one in the background.
      .sort((a, b) => Number(b.card!.visible) - Number(a.card!.visible) || b.card!.seen - a.card!.seen);
    for (const { socket } of to === 'one' ? ready.slice(0, 1) : ready)
      try {
        socket.send(text);
      } catch {
        /* This page has just closed. */
      }
  }
  async fetch() {
    // An expired draft closes with 4004 on hello. A failed HTTP upgrade looks
    // like a network outage to the browser and would make it retry forever.
    if (this.cards().length >= sockets) return new Response('Too many open pages', { status: 429 });
    // Whoever knows only the name of a draft must not keep its owner out. Silent connections go.
    const silent = this.ctx
      .getWebSockets()
      .map((socket) => ({ socket, card: socket.deserializeAttachment() as Card | null }))
      .filter(({ card }) => card && !card.open)
      .sort((a, b) => b.card!.seen - a.card!.seen);
    silent.forEach(({ socket, card }, i) => {
      if (i >= strangers - 1 || Date.now() - card!.seen > greeting) socket.close(4009, 'Say hello first');
    });
    const { 0: client, 1: server } = new WebSocketPair();
    // Answers a page's heartbeat without waking this room.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ open: false, seen: Date.now(), visible: true } satisfies Card);
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== 'string' || data.length > pictureSize + 10_000) return socket.close(4000, 'Too long');
    const minute = Math.floor(Date.now() / 60_000),
      before = this.heard.get(socket);
    const count = before?.minute === minute ? before.count + 1 : 1;
    this.heard.set(socket, { minute, count });
    if (count > perMinute) return socket.close(4008, 'Too many messages');
    let message: FromApp;
    try {
      message = JSON.parse(data) as FromApp;
      if (!message || typeof message.type !== 'string') return socket.close(4000, 'Not a message');
    } catch {
      return socket.close(4000, 'Not a message');
    }
    const card = socket.deserializeAttachment() as Card;
    const head = this.head;
    if (!head) return socket.close(4004, 'This draft has expired.');
    if (message.type === 'hello') {
      const locks = this.ctx.storage.kv.get<Locks>('locks')!;
      if (!same(locks.app, await digest(String(message.key)))) return socket.close(4001, 'Wrong key');
      socket.serializeAttachment({ open: true, seen: Date.now(), visible: !!message.visible } satisfies Card);
      const have = message.have ?? {};
      const names = this.names();
      const missing = names.filter(([name, revision]) => have[name] !== revision).map(([name]) => name);
      // Only this page needs its missing files, which can include several assemblies.
      this.sendDraft(this.head!, names, missing, socket, !message.seeded);
      // A page reloads to show new assemblies. It gets the open questions again.
      for (const [id, { ask, revision }] of this.waiting) this.send({ type: 'ask', id, ask, revision }, 'one');
      return;
    }
    if (!card.open) return socket.close(4009, 'Say hello first');
    if (message.type === 'seen')
      return socket.serializeAttachment({ ...card, seen: Date.now(), visible: !!message.visible } satisfies Card);
    if (message.type === 'answer') {
      const pending = this.waiting.get(message.id);
      if (pending && pending.revision===message.revision) pending.done(reply(pending.ask, message.answer));
    }
  }
  webSocketClose(socket: WebSocket, code: number, reason: string) {
    this.left = Date.now();
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) socket.close(code, reason);
    else socket.close();
  }
}
