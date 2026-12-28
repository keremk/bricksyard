// Offline checks for exported files and the aggregate supplier comparison.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { batchLines, pickABrickFiles } from './batches.mjs';
const file = name => readFileSync(new URL('../docs/sourcing/'+name,import.meta.url), 'utf8');

// Fabricated numeric keys exercise file limits without creating shopping lists.
let tests = 0;
for (const cap of [200,300]) {
  for (const size of [0,1,199,200,201,299,300,301,535,823,1432]) {
    const source = Array.from({length:size}, (_,i)=>[String(90000000+i),i%7+1]);
    // Repeat the same entries on both sides of each group boundary.
    const files = pickABrickFiles([...source,...source.toReversed()],cap);
    assert.equal(files.length, Math.ceil(size/cap));
    const received = [];
    for (const f of files) {
      const rows = f.split('\r\n');
      assert.equal(rows.shift(),'elementId,quantity');
      assert.equal(rows.pop(),'');
      assert(rows.length>0 && rows.length<=cap);
      for (const row of rows) {
        const [id,q,...tail] = row.split(',');
        assert.equal(tail.length,0);
        received.push([id,Number(q)]);
      }
    }
    assert.deepEqual(received,source.map(([id,n])=>[id,2*n]));
    tests++;
  }
}
for (const key of [null,undefined,'','a,b','1,2\r\n3',' 4','00004','=1','-2','1e3']) {
  assert.throws(()=>pickABrickFiles([[key,1]],200));
}
for (const n of [0,-1,1.5,NaN,Infinity,'5',Number.MAX_SAFE_INTEGER+1]) {
  assert.throws(()=>batchLines([['A',n]],200));
  assert.throws(()=>batchLines([['A',1]],n));
}
assert.throws(()=>batchLines([['A',Number.MAX_SAFE_INTEGER],['A',1]],200));
// Same design, different prints. Never combine these.
assert.equal(pickABrickFiles([['6554425',1],['6554504',2],['6554425',2]],200)[0],
  'elementId,quantity\r\n6554425,3\r\n6554504,2\r\n');

const [header,...lines] = file('retail-summary.csv').trim().split(/\r?\n/);
const fields = header.split(',');
let observations=0;
for (const line of lines) {
  const values = line.split(',');
  assert.equal(values.length,fields.length);
  const r = Object.fromEntries(fields.map((f,i)=>[f,Number(values[i])]));
  observations+=r.store_listings;
  assert.equal(r.available_listings+r.out_of_stock_listings,r.store_listings);
  assert.equal(r.rb_inventory_units,r.pooled_matched_units+r.pooled_gap_units);
  assert(r.own_set_matched_units<=r.pooled_matched_units && r.pooled_matched_units<=r.rb_inventory_units);
  assert(r.own_set_matched_variants<=r.pooled_matched_variants && r.pooled_matched_variants<=r.rb_variants);
  for (const k of ['own_set','pooled']) {
    assert.equal(Number((r[k+'_matched_units']*100/r.rb_inventory_units).toFixed(1)),r[k+'_matched_pct']);
    assert(Number.isFinite(r[k+'_matched_usd']) && r[k+'_matched_usd']>0);
  }
}
assert.equal(lines.length,7);
assert.equal(observations,2783);
console.log('Passed '+tests+' file-boundary cases, input checks, print separation and seven retail summary checks.');
