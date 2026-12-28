// One physical pilot, independent of the renderer. Run with --write to refresh its exports.
// Coordinates are LDraw units (LDU), +Y down. Origin is the centre of the base's stud plane.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pickABrickFiles } from './batches.mjs';

const file = (name) => new URL('../docs/sourcing/' + name, import.meta.url);
const [fields, ...rows] = readFileSync(file('us-elements.csv'), 'utf8').trim().split(/\r?\n/);
const keys = fields.split(',');
const catalog = new Map(rows.map((line) => {
  // This small, local fixture has no quoted fields.
  const values = line.split(',');
  assert.equal(values.length, keys.length);
  const el = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
  return [el.purpose, el];
}));
assert.equal(catalog.size, rows.length);
assert.equal(new Set(rows.map(s => s.split(',')[1])).size, rows.length);

// X and Z in studs from the back left, height in plates up from the base's top.
// The catalogue parts here all have their long dimension on X before turning.
const frame = [], leaf = [];
const pivot = [0, -38, -60];
function place(target, key, x, z, height, turn = false) {
  target.push({key, pos:[20*x - 80, -8*height, 20*z - 120], turn});
}
const step = (target) => target.push(null);

for (const z of [3, 9]) place(frame, 'base', 4, z, 0);
step(frame);
for (const x of [1, 3, 5, 7]) place(frame, 'water', x, 6, 1, true);
for (const x of [2, 6]) place(frame, 'foam', x, 8.5, 1);
step(frame);
for (const x of [0.5, 7.5]) place(frame, 'pier', x, 3, 3, true);
for (const x of [2, 6]) place(frame, 'bed', x, 10, 3);
step(frame);
for (const x of [0.5, 7.5]) place(frame, 'anchor', x, 3, 6, true);
for (const height of [4, 5]) {
  for (const x of [2, 6]) place(frame, 'lift', x, 10, height);
  step(frame);
}
for (const x of [2, 6]) for (const z of [9.5, 10.5]) place(frame, 'cap', x, z, 6);
step(frame);

place(leaf, 'deck', 4, 6, 7, true);
step(leaf);
for (const x of [1.5, 6.5]) place(leaf, 'bearing', x, 3, 6, true);
step(leaf);
for (const z of [4, 8]) {
  for (let x = 1.5; x < 7; x++) place(leaf, 'plank', x, z, 8, true);
  if (z === 4) step(leaf);
}
const axle = {key:'axle', pos:pivot, turn:false};
const placements = [...frame, ...leaf, axle].filter(Boolean);
const guards = ['legs','tunic','head','helmet'];
const twoGuards = [...guards,...guards].map(key => ({key}));
const quantities = (parts) => {
  const counts = new Map();
  for (const {key} of parts) counts.set(key, 1 + (counts.get(key) || 0));
  return [...counts].map(([key, qty]) => ({...catalog.get(key), qty}));
};
const pilot = quantities(placements);
const extra = quantities(twoGuards);
const total = (list) => list.reduce((sum, p) => sum + p.qty * Number(p.price_cents_us), 0);
const both = [...pilot, ...extra];

const straight = '1 0 0 0 1 0 0 0 1', turn90 = '0 0 1 0 1 0 -1 0 0';
const origin = [0, 0, 0];
function line(part, offset = origin) {
  if (part === null) return '0 STEP';
  const p = catalog.get(part.key);
  const pos = part.pos.map((v, i) => v - offset[i]);
  assert(p.ldraw_part && p.ldraw_color);
  return [1, p.ldraw_color, ...pos, part.turn ? turn90 : straight, p.ldraw_part + '.dat'].join(' ');
}
const mpd = [
  '0 FILE bridge.ldr', '0 Hand-lift drawbridge hinge test - 8 x 12 studs', '0 Name: bridge.ldr',
  '0 Author: Legoset', '0 !LDRAW_ORG Unofficial_Model',
  ...frame.map(p => line(p)),
  '1 16 ' + pivot.join(' ') + ' ' + straight + ' leaf.ldr',
  '0 STEP', line(axle),
  '0 FILE leaf.ldr', '0 Drawbridge leaf - origin on axle', '0 Name: leaf.ldr',
  '0 Author: Legoset', '0 !LDRAW_ORG Unofficial_Model',
  ...leaf.map(p => line(p, pivot)), '0 NOFILE'
];
const lines = (rows) => rows.join('\r\n') + '\r\n';
const pickABrick = (list) => {
  const files = pickABrickFiles(list.map(p => [p.element_id, p.qty]), 200);
  assert.equal(files.length, 1, 'Expected one CSV per pilot option');
  return files[0];
};
const wanted = lines(['<INVENTORY>', ...pilot.map(p => {
  assert(p.bricklink_part && p.bricklink_color);
  return '  <ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>' + p.bricklink_part +
    '</ITEMID><COLOR>' + p.bricklink_color + '</COLOR><MINQTY>' + p.qty +
    '</MINQTY><CONDITION>N</CONDITION></ITEM>';
}), '</INVENTORY>']);

assert.equal(placements.length, 38);
assert.equal(pilot.length, 12);
assert.equal(mpd.filter(l => /^1 .*\.dat$/.test(l)).length, placements.length);
assert.equal(total(pilot), 717);
assert.equal(total(extra), 700);
assert.equal(total(both), 1417);
assert.equal(both.length, 16);
const artifacts = {
  'bridge.mpd': lines(mpd),
  'bridge-pick-a-brick.csv': pickABrick(pilot),
  'bridge-bricklink.xml': wanted,
  'bridge-and-guards-pick-a-brick.csv': pickABrick(both),
};
for (const [name, text] of Object.entries(artifacts)) {
  if (process.argv.includes('--write')) writeFileSync(file(name), text);
  assert.equal(readFileSync(file(name), 'utf8').replaceAll('\r\n','\n'), text.replaceAll('\r\n','\n'), 'Stale export ' + name);
}
console.log('Verified 38 placements, 12 lots, $7.17. Two optional guards add 8 pieces ($7.00).');
