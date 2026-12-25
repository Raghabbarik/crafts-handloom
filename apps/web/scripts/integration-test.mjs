import assert from 'node:assert/strict';

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:3200';

async function run() {
  console.log(`Running TruKala integration tests against ${BASE}...`);

  // 1. Redis health check
  const healthRes = await fetch(`${BASE}/api/health/redis`);
  assert.equal(healthRes.status, 200, 'GET /api/health/redis should return 200');
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true, 'health.ok should be true');
  console.log('✓ /api/health/redis ok:', healthJson.redis.mode);

  // 2. Paginated products API
  const prodRes = await fetch(`${BASE}/api/cache/products?page=1&limit=3`);
  assert.equal(prodRes.status, 200, 'GET /api/cache/products should return 200');
  const prodJson = await prodRes.json();
  assert.ok(Array.isArray(prodJson.products), 'products should be an array');
  assert.ok(prodJson.products.length <= 3, 'pagination limit=3 should be respected');
  assert.ok(prodJson.pagination && prodJson.pagination.limit === 3, 'pagination metadata present');
  console.log('✓ /api/cache/products pagination ok, count:', prodJson.products.length);

  // 3. Site settings API
  const siteRes = await fetch(`${BASE}/api/site-settings?fresh=1`);
  assert.equal(siteRes.status, 200, 'GET /api/site-settings should return 200');
  const siteJson = await siteRes.json();
  assert.ok(Array.isArray(siteJson.featuredCategories), 'featuredCategories should exist');
  console.log('✓ /api/site-settings ok');

  // 4. Hidden Admin / Employee routes must return 404
  const adminRes = await fetch(`${BASE}/admin`);
  assert.equal(adminRes.status, 404, '/admin should return 404');
  const empRes = await fetch(`${BASE}/employe`);
  assert.equal(empRes.status, 404, '/employe should return 404');
  console.log('✓ Hidden portal routes (/admin, /employe -> 404) ok');

  // 5. Telemetry p95 endpoint
  const telRes = await fetch(`${BASE}/api/telemetry`);
  assert.equal(telRes.status, 200, 'GET /api/telemetry should return 200');
  const telJson = await telRes.json();
  assert.ok('p95Ms' in (telJson.summary || {}), 'telemetry summary should include p95Ms');
  console.log('✓ /api/telemetry p95Ms ok');

  console.log('All TruKala integration checks passed!');
}

run().catch((err) => {
  console.error('Integration test failed:', err);
  process.exit(1);
});
