import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/server';
import card from 'virtual:card';
import { z } from 'zod';
import { shade, choices, parts } from '../src/catalog/parts.ts';
import { budget, fileName, type Ask, type Head, type Policy } from '../src/live/design.ts';
import type { Project, V } from '../src/project/format.ts';
import { guide,topics } from './guide.ts';
import { catalog, nearby } from './catalog.ts';
import { keepDays, perDay } from './limits.ts';
import { digest, type Reply, type Room } from './room.ts';
import type { Meter } from './meter.ts';


export interface Env {
  CALLS: RateLimit;
  NEW: RateLimit;
}
export interface Rooms {
  Room: DurableObjectNamespace<Room>;
  Meter: DurableObjectNamespace<Meter>;
}
// What the tools call. Every method answers with a value or a refusal.
type Calls = Pick<
  Room,
  'create' | 'read' | 'question' | 'answer' | 'file' | 'propose' | 'begin' | 'finish' | 'write' | 'ask'
>;
interface Caller {
  env: Env;
  rooms: Rooms;
  // The website that shows the drafts
  site: string;
  address: string;
  // The app that calls, if it says so
  agent: string;
}
const appName = (agent: string) =>
  /claude/i.test(agent) ? 'Claude' : /codex/i.test(agent) ? 'Codex' : /openai|chatgpt/i.test(agent) ? 'ChatGPT' : undefined;
const cardUri = 'ui://bricks-yard/card';
type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };
interface Answer {
  content: Content[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
  [key: string]: unknown;
}
const say = (value: unknown, ...more: Content[]): Answer => ({
  content: [
    { type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 1) },
    ...more,
  ],
});
// The owner follows the build on this page, and only the agent can hand it over.
// A message that is ready to copy gets sent. A field called link was often kept back.
const invite = (link: string) => `Watch your set take shape here, and keep the page open: ${link}`;
// The card in the conversation reads the same data as the model.
const show = (value: Record<string, unknown>, ...more: Content[]): Answer => ({ ...say(value, ...more), structuredContent: value });
const fail = (text: string): Answer => ({ ...say(text), isError: true });
const base64 = (bytes: Uint8Array) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
};
const token = (bytes: number) =>
  base64(crypto.getRandomValues(new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');

// ---- What the tools accept. Plain shapes only, since some clients can't read unions.
const project = z.string().max(120).describe('The private "project" value from open_project');
const base = z.number().int().optional().describe('Revision you last saw. The call is refused if someone changed the project since.');
const name = z.string().trim().min(1).max(60);
const ownerKey = async (secret: string) => (await digest('owner:' + secret)).slice(0, 48);
const policy=z.enum(['about','at-most','exact']);
const target=z.number().int().min(1).max(10_000);
const moduleName=z.string().regex(fileName);
const revision=z.number().int().min(0);
const vector=z.array(z.number().min(-5000).max(5000)).length(3);
const size=z.number().int().min(1).max(256);
const coord=z.number().int().min(0).max(255);
const block=z.strictObject({
  name, x:coord,z:coord,y:z.number().int().min(0).max(499).default(0),w:size,d:size,h:z.number().int().min(1).max(500),
  shape:z.enum(['box','round','gable']).default('box'),color:z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
// Rows are for the model alone, so they go without line breaks.
const rows=(value:unknown)=>say(JSON.stringify(value));
const feature=z.strictObject({name,look:z.string().trim().min(1).max(200),build:z.string().trim().min(1).max(200)});
const verdict=z.strictObject({feature:name,result:z.enum(['matched','substituted','missing']),note:z.string().trim().min(1).max(200).optional()});
const stage=z.string().trim().min(1).max(80);
const page={start:z.number().int().min(0).default(0),limit:z.number().int().min(1).max(200).default(80)};
export async function create({env,rooms,site,address}:Omit<Caller,'agent'>,title:string,count:number,rule:Policy,{seed,handoff=false,by}:{seed?:Project;handoff?:boolean;by?:Head['by']}={}) {
  if(!(await env.NEW.limit({key:address})).success)throw Error('Too many new projects. Try again in a minute.');
  if(!(await rooms.Meter.getByName('all').take(perDay.projects,perDay.share,address)))throw Error('Daily project limit reached. Open an existing project or try again tomorrow.');
  const id=token(16).replaceAll('_','-').toLowerCase();
  // A web launcher puts its prompt in browser history. Give it a one-use code
  // instead of the edit key. Only the MCP client receives the latter.
  const code=handoff?'once-'+token(24):undefined;
  const pass=code?{key:await digest(code),salt:token(24),until:Date.now()+30*60_000}:undefined;
  const tool=pass?await digest(pass.salt+code):token(24),app=await ownerKey(tool);
  await rooms.Room.getByName(id).create(id,title,{tool:await digest(tool),app:await digest(app),linked:true,handoff:pass},count,rule,seed,by);
  const link=site+'/#draft='+id+'.'+app;
  return code?{handoff:id+'.'+code,link}:{project:id+'.'+tool,link};
}

export function register(server: McpServer, { env, rooms, site, address, agent }: Caller) {
  // A project value is its public name, a dot and the secret half.
  const find = async (value: string) => {
    const [id, secret] = value.trim().split('.');
    if (!/^[a-z\d-]{3,64}$/.test(id ?? '') || !secret || secret.length > 64) return;
    const app = await ownerKey(secret);
    return { id, room: rooms.Room.getByName(id) as unknown as Calls, key: await digest(secret), link: `${site}/#draft=${id}.${app}` };
  };
  const caller = () => appName(`${server.server.getClientVersion()?.name} ${agent}`);
  type Found = NonNullable<Awaited<ReturnType<typeof find>>>;
  async function using<T extends object>(
    value: string,
    work: (found: Found) => Promise<Reply<T>>,
    then: (result: T, found: Found) => Answer | Promise<Answer>,
  ) {
    const found = await find(value);
    if (!found) return fail('That is not a project value. Copy the whole "project" text that open_project returned.');
    if (!(await env.CALLS.limit({ key: found.id + address })).success)
      return fail('Too many calls in one minute. Wait a moment, then go on.');
    const result = await work(found);
    if ('refused' in result) return fail(result.refused);
    return then(result as T, found);
  }
  // Routine generation appends revisions. Retention and draft expiry run
  // separately. Keep the conversation's single layout approval sufficient.
  const read = { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    change = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
  registerAppResource(
    server,
    'Bricks Yard card',
    cardUri,
    { description: 'Questions about a new layout, and the model that was made from the answers' },
    () => ({
      contents: [{ uri: cardUri, mimeType: RESOURCE_MIME_TYPE, text: card, _meta: { ui: { prefersBorder: true } } }],
    }),
  );

  server.registerTool(
    'open_project',
    {
      title:'Start a brick set',
      description:'Open one live Bricks Yard project. The result has a message with the preview link. Write it to the owner in the chat before you call any other tool. Keep project private. To continue an existing design, use get_status with its project key.',
      inputSchema:z.strictObject({title:name,target:target.default(500),policy:policy.default('about')}),
      annotations:change,
    },
    async({title,target,policy})=>{
      try{
        const made=await create({env,rooms,site,address},title,target,policy,{by:caller()});
        return say({tellOwner:invite(made.link),...made,
          next:'Before your next call, write tellOwner to the owner in the chat, with the whole link. They cannot see tool results, so without it they cannot follow along. Then read the workflow guide, clarify only missing decisions, propose a layout. Keep project private.',
          kept:'Online drafts expire '+keepDays+' days after the last edit. Finished models can be saved locally.'});
      }catch(e){return fail((e as Error).message)}
    },
  );

  registerAppTool(
    server,
    'ask_owner',
    {
      title: 'Ask the owner about the layout',
      description:
        'Show the owner a short form before the first layout: the display footprint, drawn to scale, and up to five questions of yours with options to choose from. Ask what changes the design and what they have not said yet, such as place and season, era, piece count, colors, must-have details or a budget. Give every question a suggestion, so that they can accept everything with one press.',
      inputSchema: z.strictObject({
        project,
        understood: z
          .string()
          .min(1)
          .max(400)
          .describe('How you read the drawing or the wish, in one or two plain sentences, so that the owner can correct you now'),
        table: z
          .strictObject({ width: z.number().min(64).max(1024), depth: z.number().min(64).max(1024) })
          .describe('Display size in millimetres: what the owner said, or your best suggestion. They can change it in the form.'),
        questions: z
          .array(
            z.strictObject({
              id: z.string().regex(/^[a-z][a-z\d-]{0,23}$/),
              question: z.string().min(1).max(90).describe('One short question, such as Which season?'),
              options: z
                .array(z.strictObject({ label: z.string().min(1).max(44), note: z.string().max(90).optional() }))
                .min(2)
                .max(6),
              suggested: z.array(z.string()).min(1).max(6).describe('The label you would choose, or several where that is allowed'),
              several: z.boolean().optional().describe('Whether more than one option can be chosen'),
            }),
          )
          .max(5),
      }),
      annotations: change,
      _meta: { ui: { resourceUri: cardUri } },
    },
    async ({ project: value, ...form }) => {
      for (const { id, options, suggested, several } of form.questions) {
        const missing = suggested.find((label) => !options.some((o) => o.label === label));
        if (missing) return fail(`The suggestion “${missing}” of question “${id}” is not one of its options.`);
        if (suggested.length > 1 && !several) return fail(`Question “${id}” takes one answer. Suggest one, or set several.`);
      }
      if (new Set(form.questions.map((q) => q.id)).size < form.questions.length) return fail('Two questions have the same id.');
      return using(
        value,
        ({ room, key }) => room.question(key, form),
        (asked, { link }) =>
          show({
            card: 'questions',
            ...asked,
            link,
            tellOwner: invite(link),
            next: 'End your turn now, with a message that includes the preview link from tellOwner, also if you sent it before. In Claude Code, in the cloud or anywhere else, and in every terminal no form appears: ask the same questions in one message, with your suggestions. In a Claude or ChatGPT chat the owner sees these questions as a form, so add only one short sentence that you have a few questions, without repeating them. Their answers come as their next message, and get_status has them, too.',
          }),
      );
    },
  );
  // For the form and the layout in the conversation. Models have no use for it.
  registerAppTool(
    server,
    'card_state',
    {
      title: 'Update a card in the conversation',
      description: 'Used by the forms and pictures that Bricks Yard shows in a conversation, to keep them current.',
      inputSchema: z.strictObject({
        project,
        answers: z
          .strictObject({
            number: z.number().int(),
            table: z.strictObject({ width: z.number(), depth: z.number() }).optional(),
            choices: z.record(z.string().max(24), z.array(z.string().max(200)).max(8)),
          })
          .optional(),
      }),
      annotations: change,
      _meta: { ui: { visibility: ['app'] } },
    },
    async ({ project: value, answers }) =>
      using(
        value,
        ({ room, key }) => (answers ? room.answer(key, answers.number, { table: answers.table, choices: answers.choices }) : room.read(key)),
        ({ draft, asked }) =>
          show({
            form: asked?.form.number,
            answers: asked?.answers,
            layout: draft.approved ?? draft.revision,
            agreed: draft.approved,
          }),
      ),
  );


  server.registerTool('read_guide',{
    title:'Read the construction guide',description:'Read workflow and kit first. Read reference for a photo, catalog for every shape and its colors, facades for buildings.',
    inputSchema:z.strictObject({topic:z.enum(topics)}),annotations:read,
  },async({topic})=>say(topic==='catalog'?catalog():guide[topic]));

  server.registerTool('search_bricks',{
    title:'Find catalog bricks',
    description:'Search orderable catalog variants by shape, keyword, dimensions such as 1x4, element ID, or color. Dimensions w,d are in studs, h in plates. Use code and color with k.part or placement id with k.put. Use figures to mix outfits.',
    inputSchema:z.strictObject({
      query:z.string().max(120).default(''),color:z.number().int().optional(),kind:z.string().max(30).optional(),
      figures:z.boolean().default(false),start:page.start,limit:z.number().int().min(1).max(80).default(24)
    }),annotations:read,
  },async({query,color,kind,figures,start,limit})=>{
    if(figures)return rows({slots:['legs','torso','head','hair or hat'],choices:choices.map(list=>list.map(i=>[i.id,i.ref,shade(i.color),i.cents])),
      use:'person:legsID:torsoID:headID:hairID'});
    const {found,hint}=nearby(query,kind,color);
    return rows({catalogElements:parts.size,total:found.length,start,...(hint?{hint}:{}),
      rows:found.slice(start,start+limit).map(i=>({id:i.id,code:i.code,name:i.name,kind:i.kind,color:i.color,
        shade:shade(i.color),w:i.w,d:i.d,h:i.h,elementIDs:i.components.map(e=>e.id),usCents:i.cents}))});
  });

  server.registerTool('get_status',{
    title:'Read the latest design',description:'Recover the owner link, layout, revision, owner answers, files and latest check. A one-time project code from Modify with AI returns a private project value for all further calls.',
    inputSchema:z.strictObject({project:project.describe('Private project value or the one-time value in a Modify with AI request')}),annotations:read,
  },async({project})=>{
    const once=/^([a-z0-9-]{22})\.(once-[\w-]{32})$/.exec(project.trim());
    if(!once)return using(project,({room,key})=>room.read(key),(state,{link})=>say({tellOwner:invite(link),...state,link}));
    const [,id,code]=once;
    if(!(await env.CALLS.limit({key:id+address})).success)return fail('Too many calls. Try again in a minute.');
    const room=rooms.Room.getByName(id);
    const claim=await room.claim(await digest(code),caller());
    if('refused' in claim)return fail(claim.refused);
    const tool=await digest(claim.salt+code);
    const state=await room.read(await digest(tool));
    if('refused' in state)return fail(state.refused);
    const link=site+'/#draft='+id+'.'+await ownerKey(tool);
    // The website opened the live page before it handed over. Asking for it again is noise.
    const watching=state.app!=='closed';
    return say({...(watching?{}:{tellOwner:invite(link)}),...state,link,project:id+'.'+tool,
      next:'Use this private project for all further calls. The one-time code has been used. '+
        (watching?'The owner already has the live page open, so do not send the link before the set is finished. ':
          'Before your next call, write tellOwner to the owner in the chat, with the whole link. ')+
        (state.draft.seeded?'This is their existing set, and they watch each change land on it. Read kit, assemblies and revisions, find the bricks with inspect_bricks and look, then call write_assembly. No layout and no approval are needed, unless they ask for a different overall plan. Finish with check_build, look and finish_set.':
          'The table is empty and the set has no name. Go on with the workflow guide, and send a title with propose_layout.')});
  });

  registerAppTool(server,'propose_layout',{
    title:'Show the 3D layout',description:'Send a revisable 3D composition to the live page. Give each landmark a colored mass. With a reference image, list the features to match and the bricks for each. Give each section a share of the pieces. Coordinates start at the back left. X/Z use studs, Y/height use plates. Confirm this revision in chat before calling start_build.',
    inputSchema:z.strictObject({project,base,title:name.optional().describe('Name for a set that has none yet'),summary:z.string().trim().min(1).max(420),width:size,depth:size,
      blocks:z.array(block).min(1).max(96),target:target.optional(),policy:policy.optional(),
      features:z.array(feature).max(40).optional().describe('What makes the reference recognizable: how it looks, and how you will build or substitute it. Kept until you send a new list.'),
      sections:z.array(z.strictObject({name:stage,pieces:z.number().int().min(1).max(10_000)})).max(40).optional().describe('Pieces per k.section name, for check_build to compare')}),
    annotations:change,_meta:{ui:{resourceUri:cardUri}}
  },async({project,base,title,target,policy,...layout})=>{
    const outside=layout.blocks.find(b=>b.x+b.w>layout.width||b.z+b.d>layout.depth||b.y+b.h>500);
    if(outside)return fail(outside.name+' exceeds the display footprint or maximum height. Adjust it before showing the plan.');
    return using(project,({room,key})=>room.propose(key,layout,target,policy,base,caller(),title),async({draft,app},{link,room,key})=>{
      const pictures:Content[]=[];
      const shares=draft.layout?.sections?.reduce((n,s)=>n+s.pieces,0);
      if(app==='open'){
        const answer=await room.ask(key,{kind:'look',view:'home'});
        if('picture' in answer)pictures.push({type:'image',mimeType:'image/jpeg',data:answer.picture});
      }
      return show({card:'layout',title:draft.title,link,version:draft.revision,revision:draft.revision,app,
        facts:{Footprint:layout.width+' × '+layout.depth+' studs ('+(layout.width*.8).toFixed(1)+' × '+(layout.depth*.8).toFixed(1)+' cm)',
          Target:draft.policy+' '+draft.target+' pieces',
          ...(draft.layout?.features?.length?{Details:draft.layout.features.length+' to match'}:{}),Sections:String(layout.blocks.length),Plan:layout.summary},
        ...(shares&&shares>draft.target?{budget:'The sections add up to '+shares+' pieces, over the target of '+draft.target+'. Trim them before the owner approves.'}:{}),
        tellOwner:invite(link),
        next:'This is a scale sketch. Write the whole preview link in your message, also if you sent it before, and name the features you will match or substitute. In the same message ask for one approval, and ask the owner to keep the preview open and the computer awake, and to choose Always allow if their app asks about Bricks Yard. Everything after their yes runs without them. Wait for that yes before start_build.'},...pictures)
    })
  });

  server.registerTool('start_build',{
    title:'Begin the approved layout',description:'After the owner agrees in chat, send the revision of the approved layout. Keep updating modules for the rest of the build.',
    inputSchema:z.strictObject({project,revision}),annotations:change
  },async({project,revision})=>using(project,({room,key})=>room.begin(key,revision),({draft,files},{link})=>
    say({tellOwner:invite(link),revision:draft.revision,phase:draft.phase,files,seeded:draft.seeded,next:'Write tellOwner in the chat, then go on. The owner may have left. Work through to finish_set without asking them anything. Read kit, assemblies and catalog. Build one typical section, compare it with the reference, then repeat it. Inspect with check_build and look.'})));

  server.registerTool('write_assembly',{
    title:'Build or revise one section',description:'Save one JavaScript assembly in the isolated workshop. Use numbered names in build order, export default function(k) or store helpers under shared/. Send text for a whole file, edits for small changes, restore for an earlier revision, or remove. Read assemblies and kit first.',
    inputSchema:z.strictObject({project,base,name:moduleName,about:z.string().trim().min(1).max(140),
      text:z.string().min(1).max(budget.each).optional(),
      edits:z.array(z.strictObject({find:z.string().min(1).max(8000),replace:z.string().max(budget.each)})).min(1).max(40).optional()
        .describe('Changes to the current file, in order. Each find must occur exactly once.'),restore:revision.optional(),remove:z.boolean().optional()}),
    annotations:change
  },async({project,base,name,about,text,edits,restore,remove})=>{
    if(Number(text!==undefined)+Number(!!edits)+Number(restore!==undefined)+Number(!!remove)!==1)return fail('Choose exactly one of text, edits, restore, or remove:true.');
    return using(project,({room,key})=>room.write(key,name,text,about,base,restore,edits),
      ({draft,app})=>say({saved:true,name,revision:draft.revision,app,about,check:'Run check_build to see the physical count and catch mistakes.'}));
  });
  server.registerTool('read_assembly',{
    title:'Read assembly source',description:'Read current or earlier source and list available revisions for this file.',
    inputSchema:z.strictObject({project,name:moduleName,revision:revision.optional()}),annotations:read,
  },async({project,name,revision})=>using(project,({room,key})=>room.file(key,name,revision),file=>say({name,...file})));

  const ask=(value:string,request:Ask)=>using(value,({room,key})=>room.ask(key,request),(reply,{link})=>{
    if('error' in reply)return fail(reply.error==='closed'?'The preview is closed, and only it can check and photograph. Go on writing the remaining sections and try again later. Once nothing is left to do without it, ask the owner to open '+link+'.':
      reply.error==='timeout'?'The preview did not answer in time. It may be in the background. Wait a moment and retry.':reply.error);
    if('picture' in reply)return say(reply.text,{type:'image',mimeType:'image/jpeg',data:reply.picture});
    if('report' in reply)return say({...reply.report,...(reply.budget?{budget:reply.budget}:{})});
    return rows(reply);
  });
  server.registerTool('check_build',{
    title:'Check buildability and count pieces',description:'Validate the current revision in the live app. Returns exact physical piece count, connections, narrow joints, structural advisories with locations, insertion steps, dimensions, section counts against their budget, and US catalog estimate. When the build fails, lists every missing color and the misplaced bricks in each file.',
    inputSchema:z.strictObject({project,advisoryStart:z.number().int().min(0).optional().describe('Zero-based offset for the 12 structural advisories returned per page')}),annotations:read,
  },async({project,advisoryStart})=>ask(project,{kind:'check',advisoryStart}));

  server.registerTool('look',{
    title:'Photograph the 3D model',description:'Inspect the live preview from a named view, or specify both center and offset as [x,y,z] world vectors. One stud is 1 and one plate is 0.4. shot uses a view saved with k.view. below and sections photograph a cutaway, without changing the model or what the owner sees.',
    inputSchema:z.strictObject({project,view:z.enum(['home','front','back','top','left','right','current']).default('home'),
      center:vector.optional(),offset:vector.optional(),light:z.enum(['day','dusk','studio']).optional(),
      shot:stage.optional().describe('Name of a saved view'),below:z.number().int().min(1).max(500).optional().describe('Hide bricks that start at or above this plate level'),
      sections:z.array(stage).min(1).max(20).optional().describe('Show only these sections')}),annotations:read,
  },async({project,view,center,offset,...rest})=>{
    if(!!center!==!!offset||offset&&Math.hypot(...offset)<4)return fail('Provide both camera vectors, with offset length at least 4.');
    return ask(project,{kind:'look',view,center:center as V|undefined,offset:offset as V|undefined,...rest});
  });
  server.registerTool('list_parts',{
    title:'List real components',description:'Read the itemized model bill of materials with element IDs, exact quantities, and reference US prices, including every piece of each kit. Availability and prices can change.',
    inputSchema:z.strictObject({project,...page}),annotations:read,
  },async({project,...range})=>ask(project,{kind:'parts',...range}));
  server.registerTool('inspect_bricks',{
    title:'Find placed bricks',description:'Inspect editable placements by stage or region [x,z,y,width,depth,height]. Use for surgical changes to a saved project.',
    inputSchema:z.strictObject({project,...page,stage:z.number().int().min(0).optional(),box:z.array(z.number().int()).length(6).optional()}),annotations:read,
  },async({project,...range})=>ask(project,{kind:'inspect',...range}));
  server.registerTool('finish_set',{
    title:'Finish the verified set',description:'After a successful check_build and a look at the whole model, publish the current revision to the owner’s private live page for exploration, instructions, parts and manual fine tuning. If the layout lists features, give each an honest verdict against the reference.',
    inputSchema:z.strictObject({project,revision,about:z.string().trim().min(1).max(180),match:z.array(verdict).max(40).optional()}),annotations:change,
  },async({project,revision,about,match})=>using(project,({room,key})=>room.finish(key,revision,about,match),({draft},{link})=>
    say({finished:true,revision:draft.revision,title:draft.title,link,report:draft.checked?.report,
      ...(draft.match?{match:draft.match}:{}),next:'Write the whole link and the count in your message. Name every detail that was substituted or is missing. Explain any limitations. Digital checks do not certify physical strength or live inventory.'})));
}
