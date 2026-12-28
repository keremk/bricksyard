// Offline research fixture. A key is one exact catalog identity, including color
// and decoration. Resolve supplier identities in advance. A missing ID must not
// become the literal string "undefined", which would collapse unrelated items.
import assert from 'node:assert/strict';

export function batchLines(lines, maxLines) {
  assert(Number.isSafeInteger(maxLines) && maxLines > 0, 'Invalid line limit');
  const quantities = new Map();
  for (const [key, quantity] of lines) {
    assert(typeof key === 'string' && key.trim() === key && key.length > 0, 'Unresolved catalog identity');
    assert(Number.isSafeInteger(quantity) && quantity > 0, 'Quantity must be a positive integer');
    const total = quantity + (quantities.get(key) ?? 0);
    assert(Number.isSafeInteger(total), 'Total outside exact numeric range');
    quantities.set(key, total);
  }
  const exact = [...quantities.entries()];
  const groups = [];
  for (let i=0; i<exact.length; i+=maxLines) groups.push(exact.slice(i,i+maxLines));
  return groups;
}

// CSV for the elementId,quantity template only. Supplier quantities, bytes,
// country eligibility, status and cart behavior require separate confirmation.
export function pickABrickFiles(lines, maxLines) {
  return batchLines(lines, maxLines).map(group => {
    const rows = group.map(([id,n]) => {
      assert(/^[1-9][0-9]*$/.test(id), 'Expected a numeric LEGO element ID');
      return id + ',' + n;
    });
    return ['elementId,quantity', ...rows, ''].join('\r\n');
  });
}
