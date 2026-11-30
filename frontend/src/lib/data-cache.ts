import { api } from './api';

// In-memory cache store with timestamp and pending promise sharing (deduplication)
type CacheEntry = {
  data: any;
  timestamp: number;
};

const cache = new Map<string, CacheEntry>();
const pendingPromises = new Map<string, Promise<any>>();

// Default TTL: 2 minutes for general GET requests
const DEFAULT_TTL = 120 * 1000;

export async function cachedGet<T = any>(
  url: string,
  config?: any,
  options?: { ttl?: number; forceRefresh?: boolean }
): Promise<T> {
  const ttl = options?.ttl ?? DEFAULT_TTL;
  const forceRefresh = options?.forceRefresh ?? false;

  const key = `${url}_${JSON.stringify(config?.params || {})}`;

  // 1. Return from memory cache if fresh
  if (!forceRefresh) {
    const existing = cache.get(key);
    if (existing && Date.now() - existing.timestamp < ttl) {
      return existing.data;
    }
  }

  // 2. Share ongoing promise if request is already in-flight (deduplication)
  if (pendingPromises.has(key)) {
    return pendingPromises.get(key);
  }

  // 3. Fire actual API request
  const fetchPromise = api
    .get(url, config)
    .then((res) => {
      const data = res.data;
      cache.set(key, { data, timestamp: Date.now() });
      pendingPromises.delete(key);
      return data;
    })
    .catch((err) => {
      pendingPromises.delete(key);
      throw err;
    });

  pendingPromises.set(key, fetchPromise);
  return fetchPromise;
}

export function invalidateCache(urlPattern?: string) {
  if (!urlPattern) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.includes(urlPattern)) {
      cache.delete(key);
    }
  }
}

// Master preloader for instant app-wide navigation
export async function preloadCommonData() {
  const commonEndpoints = [
    '/customers?limit=100',
    '/inventory/products',
    '/inventory/warehouses',
    '/inventory/categories',
    '/finance/invoices?type=AR&limit=100',
    '/finance/invoices?type=AP&limit=100',
    '/sales/orders?limit=100',
    '/sales/quotations?limit=100',
    '/sales/deliveries?limit=100',
    '/purchasing/orders?limit=100',
    '/purchasing/rfqs',
    '/purchasing/receipts',
    '/finance/accounts',
    '/finance/payments/cash-accounts',
    '/finance/transactions?limit=100',
    '/gl/accounts',
    '/gl/account-types',
  ];

  // Fire in parallel with graceful error handling so one failure never stops the rest
  const promises = commonEndpoints.map((ep) =>
    cachedGet(ep, undefined, { ttl: 180 * 1000 }).catch(() => null)
  );

  return Promise.allSettled(promises);
}
