const cacheManager = require('../config/redis');

/**
 * Sets standard cache observability headers without disclosing internal keys.
 */
function setCacheHeaders(res, { hit, ttl, maxAge }) {
  res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
  res.setHeader('X-Cache-TTL', String(Math.max(0, ttl || 0)));
  res.setHeader('X-Cache-Store', cacheManager.getMode());
  if (maxAge !== undefined) {
    res.setHeader('Cache-Control', `public, max-age=${maxAge}`);
  }
}

/**
 * Helper to fetch through Redis/fallback cache and attach observability headers.
 */
async function withCache(res, cacheKey, ttlSeconds, fetcher, options = {}) {
  const cached = await cacheManager.getWithTtl(cacheKey);
  if (cached.hit) {
    setCacheHeaders(res, {
      hit: true,
      ttl: cached.ttl,
      maxAge: options.publicMaxAge,
    });
    return cached.value;
  }

  const freshData = await fetcher();
  await cacheManager.set(cacheKey, freshData, ttlSeconds);
  setCacheHeaders(res, {
    hit: false,
    ttl: ttlSeconds,
    maxAge: options.publicMaxAge,
  });
  return freshData;
}

module.exports = {
  setCacheHeaders,
  withCache,
};
