import { library, matches, sections, shade, type Item } from '../src/catalog/parts.ts';

// Every shape on one line, with the numbers of the colors it comes in. Reading this once
// replaces dozens of searches and the guesses about colors between them.
let text = '';
export function catalog() {
  if (text) return text;
  const shapes = library.filter((s) => s.kind !== 'figure' && s.variants.length);
  const numbers = (list: { color: number }[]) => [...new Set(list.map((i) => i.color))].sort((a, b) => a - b);
  const lines = sections.flatMap((section) => {
    const here = shapes.filter((s) => s.category === section);
    return here.length
      ? ['', section, ...here.map((s) => `${s.code} | ${s.name} | ${s.w}×${s.d}×${s.h} | ${numbers(s.variants).join(' ')}`)]
      : [];
  });
  text = [
    'Every shape except people. A shape exists only in the colors on its line. Use k.part(code,color,x,z,y,r) without searching first.',
    'code | name | width × depth in studs × height in plates | colors',
    'Colors: ' + numbers(shapes.flatMap((s) => s.variants)).map((c) => c + ' ' + shade(c)).join(', '),
    ...lines,
  ].join('\n');
  return text;
}

// Words people use for parts, and what this catalog has instead.
const instead: [RegExp, string, string][] = [
  [/\b(railings?|balustrades?|banisters?|balcony|balconies|parapets?)\b/, 'fence', 'Fences make railings.'],
  [/\b(french|patio|glass|glazed|balcony) doors?\b/, 'tall glazed', 'Pairs of tall glazed windows make French doors. See the guide topic facades.'],
  [/\b(shutters?|louvers?|vents?)\b/, 'grille', 'Grille tiles and wall panels suggest shutters.'],
  [/\b(columns?|pillars?|posts?)\b/, 'round brick', 'Stack round bricks.'],
  [/\b(cupolas?|onion|turrets?)\b/, 'dome', 'Larger domes are stepped from round and curved plates.'],
  [/\b(coral|salmon|peach|rose)\b/, 'pink', 'There is no coral. Compare 29 Bright Pink, 84 Medium Nougat and 25 Orange in the guide topic catalog.'],
  [/\b(brackets?|side studs?|sideways|snot|headlight)\b/, '', 'No brick here has studs on its side. Add relief with plates, tiles and fences that step out from the wall.'],
  [/\b(jumpers?|half stud|offset plate)\b/, '', 'There are no half-stud offsets. Everything sits on whole studs.'],
  [/\b(invert(ed)?|overhang|corbels?)\b/, 'plate 1x', 'There are no inverted slopes. Step out one stud at a time with plates.'],
];
export function nearby(query: string, kind?: string, color?: number): { found: Item[]; hint?: string } {
  const all = library.flatMap((s) => s.variants).filter((i) => !kind || i.kind === kind);
  const search = (words: string, tint = color) => all.filter((i) => matches(words, i, tint));
  const found = search(query);
  if (found.length || !query.trim()) return { found };
  const other = instead.find(([words]) => words.test(query.toLowerCase()));
  if (other) {
    const [, words, hint] = other;
    return { found: words ? search(words) : [], hint };
  }
  const anyColor = color === undefined ? [] : search(query, -1);
  if (anyColor.length)
    return {
      found: anyColor,
      hint: `Nothing in color ${color}. These are the stocked colors: ` + [...new Set(anyColor.map((i) => i.color))].join(', ') + '.',
    };
  // Leave out one word at a time, and keep the search that still says the most.
  const words = query.trim().split(/\s+/);
  const looser = words
    .map((_, i) => words.filter((_, j) => j !== i).join(' '))
    .filter(Boolean)
    .map((q) => ({ q, found: search(q) }))
    .filter((r) => r.found.length)
    .sort((a, b) => a.found.length - b.found.length)[0];
  if (looser) return { found: looser.found, hint: `Nothing matches all of that. These match “${looser.q}”.` };
  return { found: [], hint: 'No part has that name. The guide topic catalog lists every shape. Build other things from basic bricks.' };
}
