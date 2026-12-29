import { products } from '../../data/products.js';
import { emailLink } from '../projects/model.js';

export const catalogue = new Map(products.map((p) => [p.slug, p]));
export const limit = 3;
export const maxQuantity = 100;
export const storageKey = 'hashan.shop.v1';
export const empty = { wishlist: [], comparison: [], cart: {} };

export function registerCatalogueProducts(list) {
  if (!Array.isArray(list)) return;
  for (const item of list) {
    if (item && item.slug) {
      const existing = catalogue.get(item.slug);
      catalogue.set(item.slug, existing ? { ...existing, ...item } : item);
    }
  }
}

const isValidSlug = (slug) => typeof slug === 'string' && /^[a-z0-9-]+$/i.test(slug);

export function restore(raw) {
  try {
    const data = JSON.parse(raw);
    const list = (value) =>
      Array.isArray(value) ? [...new Set(value.filter((slug) => isValidSlug(slug)))] : [];
    return {
      wishlist: list(data.wishlist),
      comparison: list(data.comparison).slice(0, limit),
      cart: Object.fromEntries(
        Object.entries(data.cart ?? {}).filter(
          ([slug, q]) => isValidSlug(slug) && Number.isInteger(q) && q > 0 && q <= maxQuantity,
        ),
      ),
    };
  } catch {
    return empty;
  }
}

export function update(state, { type, slug, quantity = 1, product = null }) {
  if (product && product.slug === slug) {
    registerCatalogueProducts([product]);
  }
  const canRemove = type === 'set' && quantity === 0 && isValidSlug(slug);
  if (!catalogue.has(slug) && !canRemove) return state;
  if (type === 'wishlist' || type === 'comparison') {
    const old = state[type];
    const next = old.includes(slug) ? old.filter((v) => v !== slug) : [...old, slug];
    if (type === 'comparison' && next.length > limit) return state;
    return { ...state, [type]: next };
  }
  if (!['add', 'set'].includes(type) || !Number.isInteger(quantity) || quantity < 0) return state;
  const cart = { ...state.cart };
  const count = type === 'add' ? (cart[slug] || 0) + quantity : quantity;
  if (count) cart[slug] = Math.min(count, maxQuantity);
  else delete cart[slug];
  return { ...state, cart };
}

export const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const linesFor = (cart) =>
  Object.entries(cart)
    .map(([slug, quantity]) => ({ product: catalogue.get(slug), quantity }))
    .filter((line) => Boolean(line.product));

export function quote(cart, notes = '') {
  const lines = linesFor(cart);
  const body = [
    'Hello Hashan Projects,',
    'Please confirm pricing, stock, delivery time and shipping for these components:',
    ...lines.map(
      ({ product: p, quantity }) =>
        quantity +
        ' x ' +
        p.name +
        ' [' +
        p.slug +
        ']' +
        (p.isInStock ? '' : ' — please check restock or alternatives'),
    ),
    notes.trim(),
    'Thank you.',
  ]
    .filter(Boolean)
    .join('\r\n');
  return {
    lines,
    body,
    url: emailLink('Component quotation request', body),
    quantity: lines.reduce((n, row) => n + row.quantity, 0),
    estimate: lines.every((row) => Number.isFinite(row.product.price))
      ? lines.reduce((sum, row) => sum + row.quantity * Math.round(row.product.price * 100), 0) / 100
      : null,
  };
}
