export const ANALYTICS_TIME_ZONE = 'Asia/Beirut';
export function analyticsDay(date = new Date()) {
  const values = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: ANALYTICS_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map(value => [value.type, value.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
export function analyticsDate(value) {
  return value ? new Intl.DateTimeFormat('en-GB', { timeZone: ANALYTICS_TIME_ZONE, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Unknown';
}
export function conversion(numerator, denominator) { return denominator > 0 ? `${(100 * numerator / denominator).toFixed(1)}%` : '—'; }
export function analyticsRange(preset, now = new Date()) {
  const today = analyticsDay(now), shift = days => new Date(Date.parse(today) + days * 86400000).toISOString().slice(0, 10);
  if (preset === 'yesterday') return { from: shift(-1), to: shift(-1) };
  return { from: shift(preset === '7' ? -6 : preset === '30' ? -29 : 0), to: today };
}
const reasons = {
  MINIMUM_CHECKOUT_NOT_REACHED: 'Below the minimum order', QUANTITY_LIMIT_EXCEEDED: 'Product quantity limit', ORDER_TOTAL_CHANGED: 'Order total changed',
  ORDER_NUMBERING_MIGRATION_REQUIRED: 'Order numbering maintenance', AUTH_REQUIRED: 'Sign-in required', SESSION_EXPIRED: 'Session expired',
  PROFILE_INCOMPLETE: 'Account information incomplete', CART_EMPTY: 'Empty cart', CART_NOT_FOUND: 'Cart unavailable', CART_SYNC_FAILED: 'Cart synchronization failed',
  PRODUCT_UNAVAILABLE: 'Product no longer available', INVALID_QUANTITY: 'Invalid quantity', INVALID_ADDRESS: 'Address validation failed',
  DEMO_ACCOUNT: 'Demo account', IDEMPOTENCY_CONFLICT: 'Checkout retry conflict', SERVICE_UNAVAILABLE: 'Service unavailable', NETWORK_UNAVAILABLE: 'Connection unavailable',
  REQUEST_TIMEOUT: 'Response timed out; outcome unconfirmed', UNKNOWN_OUTCOME: 'Order outcome unconfirmed', VALIDATION_FAILED: 'Validation failed', RATE_LIMITED: 'Too many requests',
};
export function analyticsReason(code) { return reasons[code] || 'Other validation issue'; }
