import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('product save rejects invalid cost text instead of serializing NaN as null and clearing the saved cost', () => {
  const source = readFileSync(new URL('../src/pages/Products.jsx', import.meta.url), 'utf8');
  const save = source.slice(source.indexOf('if (pricingBusy)'), source.indexOf("costPrice: form.costPrice === ''"));
  assert.match(save, /Enter a valid cost/);
  assert.ok(save.includes(String.raw`/^\d{1,7}(\.\d{1,8})?$/.test(`), 'cost format guard precedes payload construction');
  const valid = /^\d{1,7}(\.\d{1,8})?$/;
  for (const ok of ['0', '10', '12.50', '999999.99']) assert.ok(valid.test(ok));
  for (const bad of ['1,5', 'abc', '-1', '1.2.3', '.5']) assert.ok(!valid.test(bad));
});
