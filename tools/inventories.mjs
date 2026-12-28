// Re-run with uncompressed files from https://rebrickable.com/downloads/.
// node tools/inventories.mjs <directory> [--write]
// We compare version 1 for every inventory, never combining alternate editions.
// These are historical combinations, not stock checks or shopping lists.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { batchLines } from './batches.mjs';

const dir = process.argv[2];
assert(dir && !dir.startsWith('--'), 'Pass the directory of uncompressed Rebrickable CSVs.');
const source = name => readFileSync(dir + '/' + name + '.csv', 'utf8');
const local = name => new URL('../docs/sourcing/' + name, import.meta.url);
const targets = [250, 500, 1000, 1500, 2500, 4000, 6000];
const records = new Map(), index = new Map(), inventory = new Map();
for (const row of source('sets').matchAll(/^(\d+-1),(.+),(\d{4}),(\d+),(\d+),[^\r\n]*$/gm)) {
  const [, id, title, year, , n] = row;
  if (+year<2020 || +year>2026) continue;
  const target = targets.find(t => Math.abs(+n-t)*10 <= t);
  if (!target) continue;
  const name = title.startsWith('"') ? title.slice(1,-1).replaceAll('""','"') : title;
  records.set(id, {id,name,year,n:+n,target});
}
for (const line of source('inventories').split(/\r?\n/)) {
  const [i, version, id] = line.split(',');
  if (version !== '1' || (!records.has(id) && !id.startsWith('fig-'))) continue;
  index.set(id,i);
  inventory.set(i,{lots:new Map(), figures:[]});
}
function add(lots, key, qty) { lots.set(key, (lots.get(key) || 0) + qty); }
for (const [,i,fig,n] of source('inventory_minifigs').matchAll(/^(\d+),(fig-\d+),(\d+)/gm)) {
  if (inventory.has(i)) inventory.get(i).figures.push([index.get(fig),+n]);
}
for (const [,i,part,color,n] of source('inventory_parts').matchAll(/^(\d+),([^,]+),(-?\d+),(\d+),False,/gm)) {
  if (inventory.has(i)) add(inventory.get(i).lots, part+'/'+color, +n);
}
const elements = new Set(source('elements').split(/\r?\n/));
const candidates = new Map();
for (const row of elements) {
  const [, part, color] = row.split(',');
  if (part && color) add(candidates, part+'/'+color, 1);
}
const sum = a => a.reduce((x,y)=>x+y,0);
// Conservative signal, not a supplier inventory test. Many special characters and
// decorated molds have no mention of a print in their description.
const printParts = new Set();
for (const line of source('parts').split(/\r?\n/)) {
  const part = line.slice(0,line.indexOf(','));
  if (/pr\d/.test(part) && /\bprint(?:ed|ing|s)?\b/i.test(line)) printParts.add(part);
}
const printLots = lots => [...lots.entries()].filter(([id])=>printParts.has(id.split('/')[0]));
const rows = [];
for (const record of records.values()) {
  const i = index.get(record.id);
  const item = inventory.get(i);
  if (!item || !item.lots.size) continue;
  const loose = sum([...item.lots.values()]);
  const lots = new Map(item.lots);
  for (const [fig,count] of item.figures) {
    const figParts = inventory.get(fig)?.lots;
    assert(figParts?.size, 'Unknown figure in ' + record.id);
    for (const [k,v] of figParts) add(lots,k,v*count);
  }
  const counts = [...lots.values()].sort((a,b)=>b-a);
  const ids = [...lots.keys()].map(k=>candidates.get(k)||0);
  const units = sum(counts);
  const top = sum(counts.slice(0,200));
  const prints = printLots(lots);
  rows.push({...record, inventory:i, loose, loosePairs:item.lots.size, units, pairs:lots.size, lots,
    printPairs:prints.length, printPieces:sum(prints.map(([,n])=>n)), loosePrints:printLots(item.lots).length,
    singles:counts.filter(n=>n===1).length, top, share:100*top/units, groups:Math.ceil(lots.size/200),
    noId:ids.filter(n=>n===0).length, severalIds:ids.filter(n=>n>1).length});
}
// Nearest-rank percentiles. Use the arithmetic midpoint for an even-size median.
const quantile = (a,q) => {
  const sorted = [...a].sort((a,b)=>a-b);
  if (q===0.5 && sorted.length%2===0) return (sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
  return sorted[Math.ceil(sorted.length*q)-1];
};
const detail = ['set,name,year,rb_count,inventory_id,loose_pieces,loose_pairs,expanded_pieces,expanded_pairs,one_off_pairs,pieces_in_top_200,percent_in_top_200,min_200_line_groups,no_element_id,multiple_element_ids,print_signal_pairs,print_signal_pieces,print_signal_pairs_before_figure_expansion'];
const printSummary = ['target,inventories,with_print_signal,with_signal_before_figure_expansion,median_pairs_with_signal,median_pieces_with_signal'];
const summary = ['target,low,high,inventories,min_pairs,p10_pairs,median_pairs,p90_pairs,max_pairs,over_200,median_pct_units_in_top_200,median_singletons,median_pairs_with_no_element_id,median_pairs_with_multiple_ids'];
for (const size of targets) {
  const group = rows.filter(r=>r.target===size).sort((a,b)=>a.pairs-b.pairs || a.id.localeCompare(b.id));
  if (!group.length) continue;
  const q = (field,p=0.5)=>quantile(group.map(r=>r[field]),p);
  printSummary.push([size,group.length,group.filter(r=>r.printPairs).length,group.filter(r=>r.loosePrints).length,q('printPairs'),q('printPieces')].join(','));
  summary.push([size,size*9/10,size*11/10,group.length,group[0].pairs,q('pairs',.1),q('pairs'),q('pairs',.9),group.at(-1).pairs,
    group.filter(r=>r.pairs>200).length,q('share').toFixed(1),q('singles'),q('noId'),q('severalIds')].join(','));
  if (size===2500) for (const r of group) {
    detail.push([r.id, '"' + r.name.replaceAll('"','""') + '"',r.year,r.n,r.inventory,
      r.loose,r.loosePairs,r.units,r.pairs,r.singles,r.top,r.share.toFixed(1),r.groups,r.noId,r.severalIds,
      r.printPairs,r.printPieces,r.loosePrints].join(','));
  }
}
// A historical frequency test for two different constraints. Color-independent
// part numbers retain prints and mold variants. Neither list implies availability.
const early = rows.filter(r=>+r.year<=2024);
const later = rows.filter(r=>+r.year>=2025);
const coverage = ['basis,catalog_size,older_sets,newer_sets,median_percent_pieces_covered,median_percent_pairs_covered,complete_inventories,median_missing_pairs'];
const frequent = ['rank,rebrickable_part,rebrickable_color,older_sets_containing_pair,older_sets_total,newer_sets_containing_pair,newer_sets_total'];
for (const basis of ['part_color','part_only']) {
  const keyOf = key => basis==='part_only' ? key.split('/')[0] : key;
  const occur = samples => {
    const freq = new Map();
    for (const r of samples) {
      for (const key of new Set([...r.lots.keys()].map(keyOf))) add(freq,key,1);
    }
    return freq;
  };
  const freq = occur(early);
  const rank = [...freq.keys()].sort((a,b) => freq.get(b)-freq.get(a) || (a<b?-1:a>b?1:0));
  if (basis==='part_color') {
    const seen = occur(later);
    for (const [i,k] of rank.slice(0,100).entries()) {
      frequent.push([i+1, ...k.split('/'), freq.get(k), early.length, seen.get(k)||0, later.length].join(','));
    }
  }
  for (const k of [...new Set([100,500,1000,2500,5000,rank.length])].filter(k=>k<=rank.length).sort((a,b)=>a-b)) {
    const palette = new Set(rank.slice(0,k));
    const pieces = [], pairs = [], missing = [];
    for (const r of later) {
      let n=0, p=0;
      for (const [key,qty] of r.lots) if (palette.has(keyOf(key))) {
        n+=qty;
        p++;
      }
      pieces.push(n*100/r.units);
      pairs.push(p*100/r.pairs);
      missing.push(r.pairs-p);
    }
    coverage.push([basis,k,early.length,later.length,quantile(pieces,.5).toFixed(1),quantile(pairs,.5).toFixed(1),
      missing.filter(n=>!n).length,quantile(missing,.5)].join(','));
  }
}
for (const [name, table] of [['references.csv',detail],['sizes.csv',summary],['coverage.csv',coverage],['frequent.csv',frequent],['prints.csv',printSummary]]) {
  const output = table.join('\n') + '\n';
  if (process.argv.includes('--write')) writeFileSync(local(name), output);
  assert.equal(readFileSync(local(name), 'utf8').replaceAll('\r',''), output, 'Source has changed: '+name);
}
console.log(summary.join('\n'));
// Verify lossless grouping before any retailer mapping. Rebrickable keys are NOT
// store element IDs. One round-trip per set for each distinct-line limit.
for (const limit of [200, 300]) {
  const distribution = new Map();
  for (const {lots} of rows) {
    const groups = batchLines(lots, limit);
    add(distribution, groups.length, 1);
    const merged = new Map();
    for (const group of groups) {
      assert(group.length > 0 && group.length <= limit);
      for (const [k,v] of group) {
        assert(!merged.has(k));
        merged.set(k, v);
      }
    }
    assert.deepEqual(merged, lots);
  }
  console.log('Round trips with '+limit+' lines per group. Groups -> inventories:',Object.fromEntries(distribution));
}
for (const row of readFileSync(local('us-elements.csv'), 'utf8').trim().split(/\r?\n/).slice(1)) {
  const [, id, design, , , , , , , rbPart, rbColor] = row.split(',');
  assert(elements.has([id, rbPart, rbColor, design].join(',')), 'Check element ' + id);
}
console.log('Element, design and Rebrickable IDs verified. '+rows.length+' sets across all samples.');
