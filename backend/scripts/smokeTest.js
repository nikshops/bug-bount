const assert = require('assert');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const cacheManager = require('../src/config/redis');
const app = require('../src/app');

async function req(baseUrl, path, { method = 'GET', token = null, body = null, headers = {} } = {}) {
  const finalHeaders = { 'Content-Type': 'application/json', ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, json };
}

async function runVerification() {
  await connectDatabase();
  await cacheManager.init();
  await cacheManager.flushAll();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  console.log(`Running NovaCart end-to-end verification against ${baseUrl}...`);
  let passed = 0;

  try {
    // 1. Health & Cache Store
    const health = await req(baseUrl, '/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.json.data.status, 'healthy');
    console.log(`  [PASS] Health check OK (cacheStore=${health.json.data.cacheStore})`);
    passed += 1;

    // 2. Categories Cache MISS -> HIT
    const cat1 = await req(baseUrl, '/categories');
    assert.strictEqual(cat1.status, 200);
    assert.strictEqual(cat1.headers.get('x-cache'), 'MISS');
    assert.ok(cat1.json.data.length >= 9);

    const cat2 = await req(baseUrl, '/categories');
    assert.strictEqual(cat2.status, 200);
    assert.strictEqual(cat2.headers.get('x-cache'), 'HIT');
    assert.ok(Number(cat2.headers.get('x-cache-ttl')) > 0);
    console.log(`  [PASS] Categories cache MISS -> HIT verified (${cat1.json.data.length} categories)`);
    passed += 1;

    // 3. Products Catalog, Featured, Trending, Detail, Availability
    const prods = await req(baseUrl, '/products?page=1&limit=12');
    assert.strictEqual(prods.status, 200);
    assert.strictEqual(prods.json.data.length, 12);
    assert.ok(prods.json.meta.pagination.total >= 40);

    const featured = await req(baseUrl, '/products/featured');
    assert.strictEqual(featured.status, 200);
    assert.ok(featured.json.data.length >= 4);

    const detail = await req(baseUrl, '/products/1');
    assert.strictEqual(detail.status, 200);
    assert.ok(detail.json.data.variants.length >= 2);
    assert.ok(detail.json.data.reviews.length >= 1);

    const avail = await req(baseUrl, '/products/1/availability');
    assert.strictEqual(avail.status, 200);
    assert.strictEqual(avail.headers.get('x-cache'), 'MISS');
    console.log(`  [PASS] Catalog, featured, detail, and availability verified (${prods.json.meta.pagination.total} active products)`);
    passed += 1;

    // 4. Customer & Admin Authentication + RBAC
    const custLogin = await req(baseUrl, '/auth/login', {
      method: 'POST',
      body: { identifier: 'customer@training-store.local', password: 'Customer@12345' },
    });
    assert.strictEqual(custLogin.status, 200);
    const customerToken = custLogin.json.data.token;
    assert.strictEqual(custLogin.json.data.user.role, 'CUSTOMER');

    const adminLogin = await req(baseUrl, '/auth/login', {
      method: 'POST',
      body: { identifier: 'admin@training-store.local', password: 'Admin@12345' },
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.json.data.token;
    assert.strictEqual(adminLogin.json.data.user.role, 'ADMIN');

    const forbiddenAdmin = await req(baseUrl, '/admin/dashboard', { token: customerToken });
    assert.strictEqual(forbiddenAdmin.status, 403);

    const allowedAdmin = await req(baseUrl, '/admin/dashboard', { token: adminToken });
    assert.strictEqual(allowedAdmin.status, 200);
    assert.ok(allowedAdmin.json.data.kpis.totalProducts >= 45);
    console.log('  [PASS] Authentication and Admin RBAC verified');
    passed += 1;

    // 5. Cart + Coupon + Simulated Order Checkout + Order History
    const addCart = await req(baseUrl, '/cart/items', {
      method: 'POST',
      token: customerToken,
      body: { productId: 4, quantity: 2 },
    });
    assert.strictEqual(addCart.status, 201);
    assert.strictEqual(addCart.json.data.itemCount, 2);

    const validateCpn = await req(baseUrl, '/coupons/validate', {
      method: 'POST',
      token: customerToken,
      body: { code: 'FREESHIP15', subtotal: addCart.json.data.summary.subtotal },
    });
    assert.strictEqual(validateCpn.status, 200);

    const applyCpn = await req(baseUrl, '/cart/coupon', {
      method: 'POST',
      token: customerToken,
      body: { code: 'FREESHIP15' },
    });
    assert.strictEqual(applyCpn.status, 200);
    assert.strictEqual(applyCpn.json.data.couponCode, 'FREESHIP15');

    const orderRes = await req(baseUrl, '/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        addressId: 1,
        shippingMethod: 'STANDARD',
        paymentMethod: 'SIMULATED_CARD',
        cardLast4: '4242',
      },
    });
    assert.strictEqual(orderRes.status, 201);
    assert.ok(orderRes.json.data.orderNumber.startsWith('NC-'));
    assert.strictEqual(orderRes.json.data.payments[0].status, 'CAPTURED');
    console.log(`  [PASS] Cart -> Coupon -> Simulated Checkout verified (${orderRes.json.data.orderNumber})`);
    passed += 1;

    // 6. Wishlist, Profile, Addresses, Reviews, Admin Inventory & Audit Logs
    const wish = await req(baseUrl, '/wishlist', { token: customerToken });
    assert.strictEqual(wish.status, 200);
    assert.ok(wish.json.data.items.length >= 1);

    const profile = await req(baseUrl, '/customer/profile', { token: customerToken });
    assert.strictEqual(profile.status, 200);

    const addrs = await req(baseUrl, '/customer/addresses', { token: customerToken });
    assert.strictEqual(addrs.status, 200);
    assert.ok(addrs.json.data.length >= 2);

    const inv = await req(baseUrl, '/admin/inventory', { token: adminToken });
    assert.strictEqual(inv.status, 200);

    const audit = await req(baseUrl, '/admin/audit-logs?limit=10', { token: adminToken });
    assert.strictEqual(audit.status, 200);
    assert.ok(audit.json.data.length >= 5);
    console.log('  [PASS] Wishlist, Profile, Addresses, Inventory, and Audit Logs verified');
    passed += 1;

    // 7. Logout + Active Session check
    const logout = await req(baseUrl, '/auth/logout', { method: 'POST', token: customerToken });
    assert.strictEqual(logout.status, 200);
    const meAfterLogout = await req(baseUrl, '/auth/me', { token: customerToken });
    assert.strictEqual(meAfterLogout.status, 401);
    console.log('  [PASS] Logout & /auth/me session revocation verified');
    passed += 1;

    console.log(`\nALL ${passed} END-TO-END CHECKS PASSED SUCCESSFULLY!`);
  } finally {
    server.close();
    await cacheManager.shutdown();
    await disconnectDatabase();
  }
}

runVerification().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
