// Shared formatting for Customer Analytics and Sales & Profit.
// Core rule: a missing value is never shown as 0. `null` renders as "Unavailable" unless the
// caller supplies a more precise state (Unknown, Not applicable, Insufficient evidence…).
import { ANALYTICS_TIME_ZONE } from './analytics-format';

const money2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export const UNAVAILABLE = 'Unavailable';
export function money(value, empty = UNAVAILABLE) { return value == null || !Number.isFinite(Number(value)) ? empty : money2.format(Number(value)); }
export function count(value, empty = UNAVAILABLE) { return value == null || !Number.isFinite(Number(value)) ? empty : integer.format(Number(value)); }
export function percent(ratio, empty = UNAVAILABLE, digits = 2) { return ratio == null || !Number.isFinite(Number(ratio)) ? empty : `${(100 * Number(ratio)).toFixed(digits)}%`; }
export function growthPercent(ratio) { return ratio == null ? 'Undefined (no previous sales)' : `${ratio > 0 ? '+' : ''}${(100 * ratio).toFixed(1)}%`; }
export function signed(value) { return value == null ? UNAVAILABLE : `${value > 0 ? '+' : ''}${integer.format(value)}`; }
export function date(value, empty = 'Unknown') { return value ? new Intl.DateTimeFormat('en-GB', { timeZone: ANALYTICS_TIME_ZONE, dateStyle: 'medium' }).format(new Date(value)) : empty; }
export function dateTime(value, empty = 'Unknown') { return value ? new Intl.DateTimeFormat('en-GB', { timeZone: ANALYTICS_TIME_ZONE, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : empty; }
export function rateWithBase(value) {
  // { numerator, denominator, rate } → "42.86% (3 of 7)"; no denominator → not measurable, not 0%.
  if (!value || value.rate == null) return value?.denominator === 0 || value?.denominator == null ? 'Not measurable yet' : UNAVAILABLE;
  return `${percent(value.rate)} (${count(value.numerator)} of ${count(value.denominator)})`;
}

const LABELS = {
  aov: 'Average order value', medianOrderValue: 'Median order value', revenue: 'Sales', previousRevenue: 'Previous sales', knownGrossProfit: 'Known gross profit', previousKnownGrossProfit: 'Previous known profit',
  knownRevenue: 'Cost-covered sales', grossMargin: 'Gross margin', markup: 'Markup', profitCoverageUnits: 'Cost coverage (units)', costStatus: 'Cost', recordedDiscounts: 'Recorded discounts', freeItemCosts: 'Free-item cost',
  promotionalRevenue: 'Promotional sales', promotionKnownGrossProfit: 'Promotion known profit', promoOrders: 'Promotion orders', promoUnits: 'Promotion units', freeUnits: 'Free units', promotionType: 'Recorded offer', currentOffer: 'Current offer',
  priceClass: 'Price class', customerGroup: 'Customer group', revenueShare: 'Share of sales', productsSold: 'Products sold', units: 'Units', orders: 'Orders', previousUnits: 'Previous units', unitDifference: 'Unit difference', unitGrowth: 'Growth %', trend: 'Trend',
  label: 'Period', count: 'Bought together', baskets: 'Qualifying orders', support: 'Support', left: 'Product', right: 'Bought with', rank: 'Rank', value: 'Value', share: 'Share', cumulativeShare: 'Cumulative share', classification: 'Class',
  uniqueBuyers: 'Buyers', repeatBuyers: 'Repeat buyers', repeatRate: 'Repeat rate', profitStatus: 'Profit status', order: 'Order', lines: 'Lines', priority: 'Priority', lastOrderAt: 'Last order', evidence: 'Evidence', action: 'Suggested action', reason: 'Why', sample: 'Sample',
  observedViews: 'Observed views', cartAdds: 'Observed cart adds', cartRemoves: 'Observed cart removes', signal: 'Recorded signal', priceSignal: 'Price comparison', status: 'Status', leakage: 'Profit reduction', segment: 'Segment', largestOrder: 'Largest order', largestOrderShare: 'Largest order share', aovWithoutLargest: 'AOV without largest order',
  registrations: 'Registrations', verified: 'Verified now', unverified: 'Not verified', verificationDateUnknown: 'Verified, date unknown', everOrdered: 'Have ordered', neverOrdered: 'Never ordered', verifiedTo7DayOrder: 'First order ≤ 7 days', verifiedTo30DayOrder: 'First order ≤ 30 days', tooRecentFor30Days: 'Too recent for 30-day check',
  ordersPlaced: 'Orders placed (incl. cancelled)', cancelledOrders: 'Cancelled orders', buyers: 'Ordering customers (incl. cancelled)', firstTimeBuyers: 'First-time buyers', returningBuyers: 'Returning buyers', repeatOrders: 'Repeat orders', bookedOrderValue: 'Booked sales', registrationStarts: 'Registration starts (observed)',
  metric: 'Metric', note: 'What it means', name: 'Name', category: 'Category', product: 'Product', date: 'Date',
};
export function label(key) { return LABELS[key] || key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase()); }

// Column-name conventions used when the backend does not send a format map.
const MONEY = /(^|[a-z])(revenue|Revenue|profit|Profit|Discounts|Costs|aov|Aov|OrderValue|Order$|cost$)/;
export function formatCell(value, key, formats = {}) {
  const format = formats[key] || (key === 'unitGrowth' ? 'growth' : key === 'unitDifference' ? 'signed' : MONEY.test(key) ? 'money' : /(Share|share|Rate|rate|Margin|margin|markup|Coverage|support)$/.test(key) ? 'percent' : null);
  if (value && typeof value === 'object' && 'rate' in value) return rateWithBase(value);
  if (value && typeof value === 'object' && Array.isArray(value.labels)) return value.labels.join(', ') || 'Insufficient evidence';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  switch (format) {
    case 'money': return money(value);
    case 'percent': return percent(value);
    case 'growth': return growthPercent(value);
    case 'signed': return signed(value);
    case 'date': return date(value, '—');
    case 'datetime': return dateTime(value, '—');
    case 'count': return count(value);
    default: return value == null ? UNAVAILABLE : typeof value === 'number' ? decimal.format(value) : String(value);
  }
}
export const GROUP_LABELS = { all: 'All customers', wholesale: 'Wholesale', retail: 'Household', unknown: 'Other' };
export const TIER_BADGE = { evidence: 'ca-badge-green', investigate: 'ca-badge-amber', insufficient: '' };
