import { useEffect, useState } from 'react';
import { apiUrl } from '../lib/apiBase';

let cachedMap = null;
let inflightPromise = null;

export async function fetchLiveProductMap() {
  if (cachedMap) return cachedMap;
  if (!inflightPromise) {
    inflightPromise = fetch(apiUrl('/api/products'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const map = new Map();
        if (data && Array.isArray(data.products)) {
          for (const item of data.products) {
            if (item && item.slug) map.set(item.slug, item);
          }
        }
        cachedMap = map;
        return map;
      })
      .catch(() => new Map())
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export function mergeLiveProduct(product, liveMap) {
  if (!product || !liveMap) return product;
  const live = liveMap.get(product.slug);
  if (!live) return product;
  return {
    ...product,
    price: typeof live.price === 'number' ? live.price : product.price,
    formattedPrice: live.formattedPrice || product.formattedPrice,
    isInStock: typeof live.isInStock === 'boolean' ? live.isInStock : product.isInStock,
    inventoryStatus: live.inventoryStatus || product.inventoryStatus,
    stockQty: typeof live.stockQty === 'number' ? live.stockQty : product.stockQty,
    externalCode: live.externalCode || product.externalCode,
    sku: live.sku || product.sku,
    publishStatus: live.publishStatus || product.publishStatus,
  };
}

export function useLiveProductMap() {
  const [liveMap, setLiveMap] = useState(cachedMap);

  useEffect(() => {
    let active = true;
    fetchLiveProductMap().then((map) => {
      if (active && map && map.size > 0) setLiveMap(map);
    });
    return () => {
      active = false;
    };
  }, []);

  return liveMap;
}
