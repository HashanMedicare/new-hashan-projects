import { useEffect, useState } from 'react';
import { apiUrl } from '../lib/apiBase.js';
import { registerCatalogueProducts } from '../features/shop/store.js';

let cachedMap = null;
let cachedSale = null;
let cachedStatus = 'loading';
let inflightPromise = null;

export async function fetchLiveProductMap({ force = false } = {}) {
  if (!force && cachedMap && cachedStatus === 'live') {
    return { map: cachedMap, sale: cachedSale, status: cachedStatus };
  }
  if (!inflightPromise || force) {
    inflightPromise = fetch(apiUrl('/api/products'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const map = new Map();
        if (data && data.configured && Array.isArray(data.products)) {
          registerCatalogueProducts(data.products);
          for (const item of data.products) {
            if (item && item.slug) map.set(item.slug, item);
          }
          cachedMap = map;
          cachedSale = data.sale || null;
          cachedStatus = 'live';
        } else {
          cachedMap = map;
          cachedSale = null;
          cachedStatus = 'unavailable';
        }
        return { map: cachedMap, sale: cachedSale, status: cachedStatus };
      })
      .catch(() => {
        cachedMap = new Map();
        cachedSale = null;
        cachedStatus = 'unavailable';
        return { map: cachedMap, sale: cachedSale, status: cachedStatus };
      })
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export function mergeLiveProduct(product, liveMap, liveStatus = 'live') {
  if (!product) return product;
  const live = liveMap?.get(product.slug);
  if (!live) {
    return {
      ...product,
      liveStatus,
      liveStockVerified: false,
    };
  }
  const hasQty = typeof live.stockQty === 'number';
  const effectivePrice =
    typeof live.effectivePrice === 'number'
      ? live.effectivePrice
      : typeof live.price === 'number'
      ? live.price
      : product.price;
  return {
    ...product,
    price: typeof live.price === 'number' ? live.price : product.price,
    regularPrice:
      typeof live.regularPrice === 'number'
        ? live.regularPrice
        : typeof live.price === 'number'
        ? live.price
        : product.price,
    salePrice: typeof live.salePrice === 'number' ? live.salePrice : null,
    effectivePrice,
    onSale: Boolean(live.onSale),
    discountPercent: Number(live.discountPercent || 0),
    saleTitle: live.saleTitle || null,
    formattedPrice: live.formattedEffectivePrice || live.formattedPrice || product.formattedPrice,
    formattedRegularPrice: live.formattedPrice || product.formattedPrice,
    isInStock: typeof live.isInStock === 'boolean' ? live.isInStock : product.isInStock,
    inventoryStatus: live.inventoryStatus || product.inventoryStatus,
    stockQty: hasQty ? live.stockQty : product.stockQty,
    externalCode: live.externalCode || product.externalCode,
    sku: live.sku || product.sku,
    publishStatus: live.publishStatus || product.publishStatus,
    isSecondHand: Boolean(live.isSecondHand || product.isSecondHand),
    condition: live.condition || product.condition || null,
    conditionNotes: live.conditionNotes || product.conditionNotes || '',
    testingStatus: live.testingStatus || product.testingStatus || '',
    warrantyTerms: live.warrantyTerms || product.warrantyTerms || '',
    linkedProductSlug: live.linkedProductSlug || product.linkedProductSlug || null,
    images: Array.isArray(live.images) && live.images.length ? live.images : product.images,
    image: live.image || product.image || null,
    projectAssignments: Array.isArray(live.projectAssignments)
      ? live.projectAssignments
      : product.projectAssignments || [],
    liveStatus,
    liveStockVerified: liveStatus === 'live' && hasQty,
  };
}

export function getStockBadgeInfo(product) {
  if (product?.liveStatus === 'unavailable') {
    return { label: 'Stock unavailable', tone: 'unavailable', available: false };
  }
  if (product?.liveStockVerified) {
    if (product.isInStock && product.stockQty > 0) {
      return { label: `In Stock (${product.stockQty} left)`, tone: 'in_stock', available: true };
    }
    return { label: 'Out of Stock (0 left)', tone: 'out_of_stock', available: false };
  }
  if (product?.liveStatus === 'live') {
    return { label: 'Stock unavailable', tone: 'unavailable', available: Boolean(product?.isInStock) };
  }
  return {
    label: product?.isInStock ? 'Checking stock…' : 'Out of Stock',
    tone: product?.isInStock ? 'loading' : 'out_of_stock',
    available: Boolean(product?.isInStock),
  };
}

export function isProductAvailableFirst(product) {
  const { tone } = getStockBadgeInfo(product);
  return tone === 'in_stock' || tone === 'loading';
}

export function sortWithUnavailableLast(list, compareFn = null) {
  const items = [...list];
  items.sort((a, b) => {
    const aAvail = isProductAvailableFirst(a) ? 0 : 1;
    const bAvail = isProductAvailableFirst(b) ? 0 : 1;
    if (aAvail !== bAvail) return aAvail - bAvail;
    return compareFn ? compareFn(a, b) : 0;
  });
  return items;
}

export function getMergedCatalogList(baseProducts, liveMap, liveStatus = 'live') {
  if (!liveMap || liveMap.size === 0) return baseProducts;
  const seen = new Set(baseProducts.map((p) => p.slug));
  const mergedBase = baseProducts.map((p) => mergeLiveProduct(p, liveMap, liveStatus));
  const extra = [];
  for (const [slug, lp] of liveMap.entries()) {
    if (!seen.has(slug) && lp.publishStatus !== 'pending_review') {
      extra.push(mergeLiveProduct(lp, liveMap, liveStatus));
    }
  }
  return [...mergedBase, ...extra];
}

export function getLiveCategoryList(baseCategories, mergedList) {
  return baseCategories.map((c) => ({
    ...c,
    count: mergedList.filter((p) => Array.isArray(p.categories) && p.categories.includes(c.slug)).length,
  }));
}

export function useLiveProductMap() {
  const [state, setState] = useState(() => ({
    liveMap: cachedMap,
    liveStatus: cachedStatus,
  }));

  useEffect(() => {
    let active = true;
    fetchLiveProductMap().then(({ map, status }) => {
      if (active) setState({ liveMap: map, liveStatus: status });
    });
    return () => {
      active = false;
    };
  }, []);

  return state.liveMap;
}

export function useLiveCatalogState() {
  const [state, setState] = useState(() => ({
    liveMap: cachedMap,
    liveSale: cachedSale,
    liveStatus: cachedStatus,
  }));

  useEffect(() => {
    let active = true;
    fetchLiveProductMap().then(({ map, sale, status }) => {
      if (active) setState({ liveMap: map, liveSale: sale, liveStatus: status });
    });
    return () => {
      active = false;
    };
  }, []);

  return state;
}
