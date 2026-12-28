// What an AI app shows inside a conversation: the questions before the first layout, and the
// layout itself. It uses the MCP Apps standard, which Claude and ChatGPT share.
import {
  App,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
  type McpUiHostContext,
} from '@modelcontextprotocol/ext-apps';
import { answered, metres, type Answers, type Form, type Question, type Table } from './form.ts';

interface State {
  form?: number;
  answers?: Answers;
  layout?: number;
  agreed?: number;
}
interface Layout {
  title: string;
  version: number;
  link?: string;
  facts: Record<string, string>;
}
type Shown = ({ card: 'questions'; link?: string } & Form) | ({ card: 'layout' } & Layout);

const root = document.getElementById('card')!;
const app = new App({ name: 'Bricks Yard', version: '1.0.0' }, {});
let project = '';

// Everything here came through a model, so it only ever becomes text.
function make<K extends keyof HTMLElementTagNameMap>(
  name: K,
  props: Record<string, unknown> = {},
  ...inside: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const it = document.createElement(name);
  Object.assign(it, props);
  it.append(...inside);
  return it;
}
function draw(name: string, props: Record<string, string | number>, ...inside: Node[]) {
  const it = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(props)) it.setAttribute(key, String(value));
  it.append(...inside);
  return it;
}

async function state(answers?: Answers & { number: number }): Promise<State | undefined> {
  try {
    const { isError, structuredContent } = await app.callServerTool({
      name: 'card_state',
      arguments: { project, ...(answers ? { answers } : {}) },
    });
    return isError ? undefined : (structuredContent as State);
  } catch {
    return;
  }
}
// The app may send the text at once, ask first, or put it in the message box. It doesn't say which.
async function send(text: string) {
  const { isError } = await app
    .sendMessage({ role: 'user', content: [{ type: 'text', text }] })
    // Without an answer in time, the message can still have arrived.
    .catch(() => ({ isError: false }));
  return isError
    ? 'This app didn’t take the message. Write it in the chat instead.'
    : 'Sent to the chat. If it’s waiting in your message box, send it from there.';
}

// ---- The questions
const reach = {width:[64,1024],depth:[64,1024]} as const;
const sizes: [string, Table][] = [
  ['Small', {width:128,depth:128}], ['Medium',{width:256,depth:256}],
  ['Large',{width:448,depth:384}], ['Wide',{width:640,depth:384}],
];
function plan({width,depth}:Table) {
  const scale=250/Math.max(512,depth);
  const w=width*scale,d=depth*scale;
  return draw('svg',{viewBox:'0 0 660 290',role:'img','aria-label':'Footprint of '+metres({width,depth})},
    draw('rect',{class:'table',x:330-w/2,y:145-d/2,width:w,height:d,rx:4}),
    ...Array.from({length:Math.floor(width/64)},(_,i)=>draw('circle',{class:'engine',cx:330-w/2+(i*64+32)*scale,cy:145-d/2+24*scale,r:4*scale})));
}
function tableField(form: Form, answers?: Answers) {
  const fits = (side: keyof Table, mm: number) => Math.min(reach[side][1], Math.max(reach[side][0], Math.round(mm / 8) * 8));
  let any = !!answers && !answers.table;
  const size = { width: fits('width', form.table.width), depth: fits('depth', form.table.depth), ...answers?.table };
  const picture = make('div', { className: 'plan' }),
    words = make('output'),
    note = make('p', { className: 'note' });
  const slider = (side: keyof Table, label: string) =>
    make('input', { type: 'range', id: side, min: String(reach[side][0]), max: String(reach[side][1]), step: '8', ariaLabel: label });
  const width = slider('width', 'Width from left to right'),
    depth = slider('depth', 'Depth from front to back');
  const chips = [
    ...sizes.map(([name, table]) => ({ chip: make('button', { type: 'button' }, name), table })),
    { chip: make('button', { type: 'button' }, 'Any that fits'), table: undefined },
  ];
  const update = () => {
    for (const { chip, table } of chips)
      chip.ariaPressed = String(table ? !any && table.width === size.width && table.depth === size.depth : any);
    width.value = String(size.width);
    depth.value = String(size.depth);
    picture.replaceChildren(plan(size));
    box.classList.toggle('any', any);
    words.textContent = any ? 'Any size' : metres(size);
    note.textContent = any?'We’ll suggest a size for your display.': (size.width/8)+' × '+(size.depth/8)+' studs · '+(size.width/25.4).toFixed(1)+' × '+(size.depth/25.4).toFixed(1)+' inches';
  };
  for (const { chip, table } of chips)
    chip.onclick = () => {
      any = !table;
      if (table) Object.assign(size, table);
      update();
    };
  for (const [side, input] of [['width', width], ['depth', depth]] as const)
    input.oninput = () => {
      any = false;
      size[side] = +input.value;
      update();
    };
  const box = make(
    'fieldset',
    { className: 'size' },
    make('legend', {}, 'How much display space do you have?'),
    make('div', { className: 'chips' }, ...chips.map((c) => c.chip)),
    picture,
    make('p', { className: 'measure' }, words, note),
    make('label', {}, make('span', {}, 'Width'), width),
    make('label', {}, make('span', {}, 'Depth'), depth),
  );
  update();
  return { box, value: () => (any ? undefined : { ...size }) };
}
function questionField({ id, question, options, suggested, several }: Question, answer?: string[]) {
  const chosen = new Set(answer ?? suggested);
  // An answer in the owner's own words
  const own = [...chosen].find((label) => !options.some((o) => o.label === label)) ?? '';
  const other = make('input', { type: 'text', maxLength: 160, value: own, placeholder: 'In your words', ariaLabel: question + ' In your words', hidden: !own });
  const more = make('button', { type: 'button' }, 'Something else');
  let mine = !!own;
  chosen.delete(own);
  const chips = options.map(({ label, note }) => ({
    label,
    chip: make('button', { type: 'button' }, label, ...(note ? [make('small', {}, note)] : [])),
  }));
  const update = () => {
    for (const { label, chip } of chips) chip.ariaPressed = String(chosen.has(label));
    more.ariaPressed = String(mine);
    other.hidden = !mine;
  };
  for (const { label, chip } of chips)
    chip.onclick = () => {
      if (several) chosen[chosen.has(label) ? 'delete' : 'add'](label);
      else {
        chosen.clear();
        chosen.add(label);
        mine = false;
      }
      update();
    };
  more.onclick = () => {
    mine = !mine || !several;
    if (mine && !several) chosen.clear();
    update();
    if (mine) other.focus();
  };
  update();
  return {
    id,
    box: make(
      'fieldset',
      { className: options.some((o) => o.note) ? 'wide' : '' },
      make('legend', {}, question),
      make('div', { className: 'chips' }, ...chips.map((c) => c.chip), more),
      other,
    ),
    value: () => [...chosen, ...(mine && other.value.trim() ? [other.value.trim()] : [])],
  };
}
// A button for the live page. The app asks the owner before it opens anything.
function preview(link: string, status: HTMLElement) {
  const open = make('button', { type: 'button' }, 'Open in 3D');
  open.onclick = async () => {
    const { isError } = await app.openLink({ url: link }).catch(() => ({ isError: true }));
    if (isError) status.textContent = 'This app can’t open the page. Use the link in the chat.';
  };
  return open;
}
function questions(form: Form & { link?: string }, before?: Answers) {
  const table = tableField(form, before),
    fields = form.questions.map((q) => questionField(q, before?.choices[q.id])),
    status = make('p', { id: 'status', role: 'status' }, before ? 'You have answered. You can change it and send it again.' : ''),
    go = make('button', { type: 'button', className: 'main' }, before ? 'Send again' : 'Design my set');
  // Not a real form: the frame around a card may not send any.
  const sheet = make(
    'section',
    {},
    make('header', {}, make('h1', {}, form.title), make('p', {}, form.understood)),
    table.box,
    ...fields.map((f) => f.box),
    make('footer', {}, status, ...(form.link ? [preview(form.link, status)] : []), go),
  );
  go.onclick = async () => {
    go.disabled = true;
    const answers: Answers = { table: table.value(), choices: Object.fromEntries(fields.map((f) => [f.id, f.value()])) };
    const now = await state();
    if (now?.form && now.form > form.number) status.textContent = 'There are newer questions further down in the chat.';
    else {
      // The message holds everything, so a failed copy on the server does no harm.
      void state({ ...answers, number: form.number });
      status.textContent = await send(['My answers for ' + form.title + ':', ...answered(form, answers).map((line) => '- ' + line)].join('\n'));
      go.textContent = 'Send again';
    }
    go.disabled = false;
  };
  root.replaceChildren(sheet);
}

// ---- The layout
const wanted = ['Footprint', 'Target', 'Details', 'Sections', 'Plan'];
function layout({ title, version, link, facts }: Layout, picture?: string) {
  const status = make('p', { id: 'status', role: 'status' }, 'Want something different? Write it in the chat.'),
    yes = make('button', { type: 'button', className: 'main' }, 'Build the set');
  const settle = (now?: State) => {
    const newer = !!now?.layout && now.layout > version,
      agreed = now?.agreed === version;
    if (newer) status.textContent = `Version ${now.layout} is further down in the chat.`;
    else if (agreed) status.textContent = 'You agreed to this layout. The set appears in Bricks Yard.';
    if (newer || agreed) yes.hidden = true;
    return newer || agreed;
  };
  yes.onclick = async () => {
    yes.disabled = true;
    if (!settle(await state())) status.textContent = await send(`I like layout version ${version}. Go ahead and build the set.`);
    yes.disabled = false;
  };
  root.replaceChildren(
    make(
      'article',
      {},
      make('header', {}, make('h1', {}, title), make('p', {}, 'Layout version ' + version)),
      ...(picture ? [make('img', { src: picture, alt: 'The proposed 3D composition' })] : []),
      make(
        'dl',
        {},
        ...wanted.filter((label) => facts[label]).map((label) => make('div', {}, make('dt', {}, label), make('dd', {}, facts[label]))),
      ),
      make('footer', {}, status, ...(link ? [preview(link, status)] : []), yes),
    ),
  );
  void state().then(settle);
}

// ---- The conversation around it
function dress(context?: McpUiHostContext) {
  if (context?.theme) applyDocumentTheme(context.theme);
  if (context?.styles?.variables) applyHostStyleVariables(context.styles.variables);
  if (context?.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts);
  const { top = 0, right = 0, bottom = 0, left = 0 } = context?.safeAreaInsets ?? {};
  root.style.padding = [top, right, bottom, left].map((side) => side + 'px').join(' ');
}
app.ontoolinput = ({ arguments: input }) => {
  project = String(input?.project ?? '');
};
app.ontoolresult = ({ content, structuredContent, isError }) => {
  const shown = structuredContent as Shown | undefined;
  if (isError || !shown?.card) {
    const text = content?.find((c) => c.type === 'text')?.text ?? '';
    // Some errors are data for the model.
    root.replaceChildren(make('p', { className: 'note' }, /^[{[]/.test(text) ? 'This layout doesn’t work yet.' : text));
    return;
  }
  if (shown.card === 'layout') {
    const image = content?.find((c) => c.type === 'image');
    layout(shown, image && `data:${image.mimeType};base64,${image.data}`);
    return;
  }
  questions(shown);
  void state().then((now) => {
    // Opened again later: show what the owner had chosen.
    if (now?.form === shown.number && now.answers) questions(shown, now.answers);
  });
};
app.ontoolcancelled = () => root.replaceChildren();
app.onhostcontextchanged = (change) => dress({ ...app.getHostContext(), ...change });
void app.connect().then(() => dress(app.getHostContext()));
