export const STORE_PICKUP_INFO = {
  locationName: 'Hashan Projects — Rajapalayam Store',
  address: 'Lions Complex, Sankarankoil Road, Rajapalayam - 626 117, Tamil Nadu',
  hours: 'Mon–Sat, 9:30 AM – 7:00 PM (TODO: Confirm store pickup hours)',
};

export const SHIPPING_CONFIG = {
  standardFeeINR: 60, // TODO: Confirm standard shipping fee
  freeShippingThresholdINR: 999, // TODO: Confirm free shipping threshold
};

export function computeShippingFee({ deliveryMethod = 'shipping', subtotalINR = 0 } = {}) {
  if (deliveryMethod === 'pickup') return 0;
  if (!(Number(subtotalINR) > 0)) return 0;
  return Number(subtotalINR) >= SHIPPING_CONFIG.freeShippingThresholdINR
    ? 0
    : SHIPPING_CONFIG.standardFeeINR;
}
