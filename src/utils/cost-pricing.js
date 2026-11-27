// Shared rules for the Cost / Profit (%) / Selling Price calculator (kept identical in the Admin App).
export const BELOW_COST = 'Selling price cannot be lower than purchase cost.';
export const partial = value => value === '' || /\.$/.test(String(value));
// Which two fields feed the calculation for an edit. Cost is ALWAYS manual and never derived.
// `anchor` is the field among Percentage ('markup') / Selling Price the Admin explicitly set last:
//  - established product (already has a cost): anchor = 'markup', so a Cost edit keeps the
//    percentage and recalculates the Selling Price;
//  - first cost on a product without cost: anchor = 'selling', so the existing price is kept and
//    the Percentage is calculated;
//  - explicit Cost + Selling Price in one editing session: Selling Price becomes the anchor, so both
//    typed values are preserved and the Percentage is calculated.
export function pricingInputs(field, anchor, values) {
  if (field === 'markup' || field === 'selling') return ['cost', field];
  if (!partial(values[anchor])) return ['cost', anchor];
  const other = anchor === 'markup' ? 'selling' : 'markup';
  return partial(values[other]) ? null : ['cost', other];
}
// Save guard, compared in whole cents. A missing cost is never treated as 0.
export function belowCost(price, cost) {
  if (String(cost ?? '').trim() === '' || String(price ?? '').trim() === '') return false;
  return Math.round(Number(price) * 100) < Math.round(Number(cost) * 100);
}
