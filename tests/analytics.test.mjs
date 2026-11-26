import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyticsDay, analyticsDate, analyticsReason, conversion, analyticsRange } from '../src/utils/analytics-format.js';
test('analytics reporting uses Beirut dates and explicit unknown values', () => {
  assert.equal(analyticsDay(new Date('2026-11-21T22:30:00Z')), '2026-11-22');
  assert.equal(analyticsDate(null), 'Unknown'); assert.equal(conversion(0, 0), '—'); assert.equal(conversion(1, 4), '25.0%');
  assert.equal(analyticsReason('MINIMUM_CHECKOUT_NOT_REACHED'), 'Below the minimum order');
  assert.equal(analyticsReason('untrusted private text'), 'Other validation issue');
});

test('Beirut date presets use calendar dates around midnight and DST', () => {
  assert.deepEqual(analyticsRange('today', new Date('2026-11-21T22:30Z')), { from: '2026-11-22', to: '2026-11-22' });
  assert.deepEqual(analyticsRange('yesterday', new Date('2026-11-21T22:30Z')), { from: '2026-11-21', to: '2026-11-21' });
  assert.deepEqual(analyticsRange('7', new Date('2026-03-29T09:00Z')), { from: '2026-03-23', to: '2026-03-29' });
  assert.deepEqual(analyticsRange('30', new Date('2026-11-21T22:30Z')), { from: '2026-10-24', to: '2026-11-22' });
});
