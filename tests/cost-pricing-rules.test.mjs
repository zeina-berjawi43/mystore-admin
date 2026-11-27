import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pricingInputs, belowCost, BELOW_COST } from '../src/utils/cost-pricing.js';
// pricingInputs(field, anchor, values) → the two fields sent to the calculator; the third is derived.
const derived = inputs => ['cost', 'markup', 'selling'].find(k => !inputs.includes(k));

test('1. new product: Cost + Selling Price → Percentage (both typed values kept)', () => {
  // No cost yet → anchor = selling. Typing cost then selling, or selling then cost:
  assert.equal(derived(pricingInputs('selling', 'selling', { cost: '8', selling: '10', markup: '' })), 'markup');
  assert.equal(derived(pricingInputs('cost', 'selling', { cost: '8', selling: '10', markup: '' })), 'markup');
  assert.equal(pricingInputs('cost', 'selling', { cost: '8', selling: '', markup: '' }), null, 'nothing to derive yet');
});
test('2. first Cost on an existing product keeps its selling price and calculates Percentage', () => {
  assert.deepEqual(pricingInputs('cost', 'selling', { cost: '8', selling: '10', markup: '' }), ['cost', 'selling']);
});
test('3. Cost-only edit on an established product keeps Percentage and recalculates Selling Price', () => {
  assert.deepEqual(pricingInputs('cost', 'markup', { cost: '12', selling: '10', markup: '25.0000' }), ['cost', 'markup']);
  assert.equal(derived(pricingInputs('cost', 'markup', { cost: '12', selling: '10', markup: '25.0000' })), 'selling');
});
test('4. Percentage-only edit keeps Cost and recalculates Selling Price', () => {
  assert.equal(derived(pricingInputs('markup', 'markup', { cost: '8', selling: '10', markup: '30' })), 'selling');
});
test('5. Selling-Price-only edit keeps Cost and recalculates Percentage', () => {
  assert.equal(derived(pricingInputs('selling', 'markup', { cost: '8', selling: '11', markup: '25' })), 'markup');
});
test('6. explicit Cost + Selling Price in one session keeps both and recalculates Percentage', () => {
  // Admin types a selling price (anchor becomes selling), then changes cost: selling is preserved.
  assert.deepEqual(pricingInputs('cost', 'selling', { cost: '9', selling: '12', markup: '25' }), ['cost', 'selling']);
});
test('Cost is never a derived field for any edit', () => {
  for (const field of ['cost', 'markup', 'selling']) for (const anchor of ['markup', 'selling']) {
    const inputs = pricingInputs(field, anchor, { cost: '8', selling: '10', markup: '25' }); assert.ok(inputs.includes('cost'), `${field}/${anchor}`);
  }
});
test('7/9/10. save guard blocks below cost (incl. negative-percentage results) and never treats missing cost as 0', () => {
  assert.equal(BELOW_COST, 'Selling price cannot be lower than purchase cost.');
  assert.equal(belowCost('9.99', '10'), true); assert.equal(belowCost('9.50', '10'), true); // e.g. cost $10 at -5%
  assert.equal(belowCost('10', '10'), false); assert.equal(belowCost('10.01', '10'), false);
  assert.equal(belowCost('1', ''), false); assert.equal(belowCost('1', null), false); assert.equal(belowCost('', '10'), false);
  assert.equal(belowCost('0.1', '0.10'), false, 'compared in cents, no floating-point drift');
  const products = readFileSync(new URL('../src/pages/Products.jsx', import.meta.url), 'utf8');
  assert.match(products, /if \(belowCost\(form\.price, form\.costPrice\)\) \{ alert\(BELOW_COST\); return; \}/);
});
