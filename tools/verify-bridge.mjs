// Independent checks for this pilot only. Stud grid, solid body envelopes, bearing centres,
// contact height and axle path. Does not estimate tolerances, load, friction or retention.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../docs/sourcing/' + file, import.meta.url), 'utf8').trim();
const rows = read('us-elements.csv').split(/\r?\n/).slice(1).map(s => s.split(','));
const slots = new Map(rows.filter(r => r[7]).map(r => [r[7] + '/' + r[8], r]));
// Native LDraw length, width, body height (positive down from the plane at the foot of the studs).
const shapes = {
  '3036': [160,120,8], '87079':[80,40,8], '2431':[80,20,8],
  '3004': [40,20,24], '32064c':[40,20,24], '3001':[80,40,24],
  '3020': [80,40,8], '3700':[40,20,24], '3707':[160,12,12],
};
let moving = false;
let pivot;
const parts = [];
const counts = new Map();
for (const line of read('bridge.mpd').split(/\r?\n/)) {
  if (line === '0 FILE leaf.ldr') moving = true;
  if (!line.startsWith('1 ')) continue;
  const tokens = line.split(' ');
  assert.equal(tokens.length, 15);
  const [col, x, y, z] = tokens.slice(1,5).map(Number);
  const mat = tokens.slice(5,14).join(' ');
  const turn = mat === '0 0 1 0 1 0 -1 0 0';
  if (!turn) assert.equal(mat, '1 0 0 0 1 0 0 0 1');
  if (tokens[14] === 'leaf.ldr') {
    assert(!moving && !pivot && !turn);
    pivot = [x,-y,z];
    continue;
  }
  const id = tokens[14].replace(/\.dat$/, '');
  const row = slots.get(id + '/' + col);
  assert(row, 'Unknown model part/color ' + id + '/' + col);
  counts.set(row[1], 1 + (counts.get(row[1]) || 0));
  const [L,W,H] = shapes[id];
  const [dx,dz] = turn ? [W/2,L/2] : [L/2,W/2];
  const [X,Y,Z] = [x,-y,z].map((v,i) => moving ? v + pivot[i] : v);
  const studs = !['87079','2431','3707'].includes(id);
  const box = {id, moving, X,Y,Z, x0:X-dx, x1:X+dx, z0:Z-dz, z1:Z+dz, low:Y-H, high:Y, studs};
  if (id === '3707') assert(!turn && !moving);
  else {
    for (const v of [box.x0,box.x1,box.z0,box.z1]) assert.equal(Math.abs(v % 20),0);
    assert.equal(Math.abs(Y % 8),0);
  }
  if (['3700','32064c'].includes(id)) assert(turn);
  parts.push(box);
}
const get = id => parts.filter(p => p.id === id);
const same = (a,b) => assert.deepEqual([...a].sort(), [...b].sort());
const pab = (name) => {
  const csv = read(name).split(/\r?\n/);
  assert.equal(csv.shift(),'elementId,quantity');
  return csv.map(s=>s.split(',')).map(([id,q])=>[id, Number(q)]);
};
same(counts, pab('bridge-pick-a-brick.csv'));
same([...counts,...['6037507','6283884','6554425','6538809'].map(id=>[id,2])],
  pab('bridge-and-guards-pick-a-brick.csv'));
const xml = [...read('bridge-bricklink.xml').matchAll(/<ITEM><ITEMTYPE>P<\/ITEMTYPE><ITEMID>(\w+)<\/ITEMID><COLOR>(\d+)<\/COLOR><MINQTY>(\d+)<\/MINQTY><CONDITION>N<\/CONDITION><\/ITEM>/g)];
same(xml.map(([,id,c,q])=>[id,c,+q]), [...counts].map(([id,q])=>{
  const r = rows.find(row=>row[1]===id);
  return [r[4],r[5],q];
}));
assert.equal(parts.length,38);
assert.equal(counts.size,12);
const [axle] = get('3707');
assert.deepEqual([axle.X,axle.Y,axle.Z],pivot);
const solids = parts.filter(p=>p!==axle);
const hit = (a,b,c,d) => Math.min(b,d) > Math.max(a,c) + 1e-8;
const overlapX = (a,b) => hit(a.x0,a.x1,b.x0,b.x1);
const overlapZ = (a,b) => hit(a.z0,a.z1,b.z0,b.z1);
const edges = new Map(parts.map(p=>[p,[]]));
function joint(a,b) { edges.get(a).push(b); edges.get(b).push(a); }
for (const a of solids) {
  for (const b of solids) {
    if (a === b || !overlapX(a,b) || !overlapZ(a,b)) continue;
    assert(!hit(a.low,a.high,b.low,b.high), 'Intersecting bodies: '+a.id+' vs '+b.id);
    // All rectangular pilot parts have a full stud grid or smooth top. Touching a tile
    // supports the free end but does not form a stud connection.
    if (a.high === b.low && a.studs) {
      assert.equal(a.moving, b.moving, 'Deck locks onto a stud at the landing');
      joint(a,b);
    }
  }
  // 6 LDU radius clearance on the entire straight insertion path, ignoring intended bores.
  if (!hit(axle.Z-6,axle.Z+6,a.z0,a.z1) ||
      !hit(axle.Y-6,axle.Y+6,a.low,a.high+(a.studs?4:0))) continue;
  assert.equal(a.id, a.moving ? '3700' : '32064c');
  assert.equal(a.Y - 10, axle.Y);
  assert.equal(a.Z, axle.Z);
  assert(a.x0 >= axle.x0 && a.x1 <= axle.x1);
  joint(a,axle);
}
assert.deepEqual(edges.get(axle).map(p=>p.X).sort((a,b)=>a-b),[-70,-50,50,70]);
function connected(start, omit) {
  const visited = new Set([start]);
  for (const part of visited) for (const next of edges.get(part)) if (next !== omit) visited.add(next);
  return visited.size;
}
assert.equal(connected(axle),38);
assert.equal(connected(get('3700')[0],axle),15);
assert.equal(connected(get('32064c')[0],axle),22);

// Project each rectangular cross-section onto the axes of both rectangles. A separating
// axis rules out overlap. Include the fixed studs as a continuous 4 LDU band (conservative).
const corners = b => [[b.low,b.z0],[b.high,b.z0],[b.high,b.z1],[b.low,b.z1]];
const range = (rect, a,b) => {
  const vals = rect.map(([y,z])=>y*a+z*b);
  return [Math.min(...vals),Math.max(...vals)];
};
const fixed = solids.filter(p=>!p.moving);
const leaf = solids.filter(p=>p.moving);
const deck = leaf.find(b=>b.id==='3036');
const landing = fixed.filter(b=>b.id==='2431' && b.high===deck.low && overlapX(deck,b) && overlapZ(deck,b));
assert.equal(landing.length,2);
assert.equal(landing.reduce((area,p)=>area+(Math.min(deck.x1,p.x1)-Math.max(deck.x0,p.x0))*
  (Math.min(deck.z1,p.z1)-Math.max(deck.z0,p.z0)),0), 6*20*20);
let minHeight = Infinity;
for (let i=0; i<=900; i++) {
  const theta = i*Math.PI/1800, c=Math.cos(theta), s=Math.sin(theta);
  for (const a of leaf) {
    const A = corners(a).map(([y,z])=>[
      axle.Y+c*(y-axle.Y)+s*(z-axle.Z), axle.Z-s*(y-axle.Y)+c*(z-axle.Z)
    ]);
    minHeight = Math.min(minHeight,...A.map(([y])=>y));
    for (const b of fixed) {
      if (!overlapX(a,b)) continue;
      const B = corners({...b,high:b.high+(b.studs?4:0)});
      const clear = [[1,0],[0,1],[c,-s],[s,c]].some(([u,v])=>!hit(...range(A,u,v),...range(B,u,v)));
      assert(clear, 'Interference at ' + i/10 + ' degrees: '+a.id+' vs '+b.id);
    }
  }
}
assert(minHeight>13.58);
console.log('Verified MPD against both CSVs and XML. One connected assembly, 15 moving pieces;');
console.log('four aligned bores, 6 x 1 stud rest, 901 angle samples without nominal body overlap.');
console.log('Lowest rotating edge above plate surface: '+(minHeight*0.4).toFixed(2)+' mm, excluding studs.');
