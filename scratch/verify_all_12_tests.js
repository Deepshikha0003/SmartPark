const http = require('http');

function req(options, body = null) {
  return new Promise((resolve, reject) => {
    const request = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) { json = data; }
        resolve({ status: res.statusCode, headers: res.headers, body: json });
      });
    });
    request.on('error', reject);
    if (body) {
      request.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    request.end();
  });
}

async function runTests() {
  console.log("==================================================");
  console.log("     STARTING SMARTPARK 12 ACCEPTANCE TESTS       ");
  console.log("==================================================");

  // Setup: Reset slots using admin credentials
  const initLogin = await req({
    hostname: 'localhost', port: 8080, path: '/api/admin/login', method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { username: 'admin', password: 'admin123' });
  const initAdminToken = initLogin.body.token;

  const currentSlots = await req({ hostname: 'localhost', port: 8080, path: '/api/slots', method: 'GET' });
  if (Array.isArray(currentSlots.body)) {
    for (const s of currentSlots.body) {
      if (s.status === 'BOOKED') {
        await req({
          hostname: 'localhost', port: 8080, path: `/api/admin/slots/${s.id}/cancel`, method: 'POST',
          headers: { Authorization: `Bearer ${initAdminToken}` }
        });
      } else if (s.status === 'MAINTENANCE') {
        await req({
          hostname: 'localhost', port: 8080, path: `/api/admin/slots/${s.id}/unblock`, method: 'POST',
          headers: { Authorization: `Bearer ${initAdminToken}` }
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // TEST 1 — Guest: Open http://localhost:8080/
  // -------------------------------------------------------------------------
  console.log("\n[TEST 1] Guest Access to Landing Page (/)");
  let res = await req({ hostname: 'localhost', port: 8080, path: '/', method: 'GET' });
  if (res.status !== 200 || typeof res.body !== 'string' || !res.body.includes('Find & Reserve Parking')) {
    throw new Error(`TEST 1 Failed: Expected landing page HTML, got status ${res.status}`);
  }
  // Verify landing page does not leak private customer or admin dashboards
  if (res.body.includes('id="admSlotsMatrix"') && res.body.includes('subview-admin-dashboard active')) {
    throw new Error("TEST 1 Failed: Landing page leaks active admin dashboard!");
  }
  console.log("✅ TEST 1 Passed: Public landing page served. Private dashboards hidden.");

  // -------------------------------------------------------------------------
  // TEST 2 — Customer Registration & Login (Customer A)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 2] Customer A Registration & Login");
  const emailA = `cust_a_${Date.now()}@smartpark.edu`;
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/auth/register',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { name: 'Customer A', email: emailA, password: 'password123' });

  if (res.status !== 200 || !res.body.token || res.body.user.role !== 'CUSTOMER') {
    throw new Error(`TEST 2 Failed: Registration failed, status ${res.status}`);
  }
  const tokenA = res.body.token;
  const userA = res.body.user;
  console.log(`Customer A registered: ID=${userA.id}, Token=${tokenA.substring(0, 8)}...`);

  // Verify login
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { email: emailA, password: 'password123' });

  if (res.status !== 200 || !res.body.token) {
    throw new Error(`TEST 2 Failed: Login failed, status ${res.status}`);
  }
  console.log("✅ TEST 2 Passed: Customer A registered and authenticated.");

  // -------------------------------------------------------------------------
  // TEST 3 — Customer A Booking (P1 for 3 hours)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 3] Customer A Booking P1 (3 hrs, ₹90)");
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/customer/slots/P1/book',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${tokenA}`
    }
  }, {
    customerName: 'Customer A',
    vehicleNumber: 'KA-01-A-1001',
    durationHours: 3
  });

  if (res.status !== 200 || res.body.status !== 'BOOKED' || res.body.fee !== 90) {
    throw new Error(`TEST 3 Failed: Booking P1 failed, status ${res.status}, body: ${JSON.stringify(res.body)}`);
  }
  console.log(`Slot P1 booked: ID=${res.body.id}, Status=${res.body.status}, Fee=₹${res.body.fee}`);
  console.log("✅ TEST 3 Passed: Customer A booked P1 for 3 hrs at ₹90.");

  // -------------------------------------------------------------------------
  // TEST 4 — Persistence (Querying slot status)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 4] Persistence Verification");
  res = await req({ hostname: 'localhost', port: 8080, path: '/api/slots/P1', method: 'GET' });
  if (res.status !== 200 || res.body.status !== 'BOOKED' || res.body.customerName !== 'Customer A') {
    throw new Error(`TEST 4 Failed: Persistence check failed: ${JSON.stringify(res.body)}`);
  }
  console.log("✅ TEST 4 Passed: Slot P1 booking persisted in database.");

  // -------------------------------------------------------------------------
  // TEST 5 — Customer A History
  // -------------------------------------------------------------------------
  console.log("\n[TEST 5] Customer A History Audit");
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/customer/history',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${tokenA}` }
  });
  if (res.status !== 200 || !Array.isArray(res.body) || res.body.length === 0) {
    throw new Error(`TEST 5 Failed: Customer A history empty or invalid`);
  }
  const hasP1 = res.body.some(h => h.slotId === 'P1' && h.action === 'BOOKED');
  if (!hasP1) throw new Error("TEST 5 Failed: P1 booking missing from Customer A history");
  console.log(`Customer A history has ${res.body.length} records.`);
  console.log("✅ TEST 5 Passed: Customer A booking recorded in personal history.");

  // -------------------------------------------------------------------------
  // TEST 6 — Customer Isolation (Customer B)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 6] Customer Data Isolation (Customer B)");
  const emailB = `cust_b_${Date.now()}@smartpark.edu`;
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/auth/register',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { name: 'Customer B', email: emailB, password: 'password123' });
  const tokenB = res.body.token;

  // Query Customer B's active bookings
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/customer/bookings',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${tokenB}` }
  });
  if (res.status !== 200 || res.body.length !== 0) {
    throw new Error(`TEST 6 Failed: Customer B sees bookings: ${JSON.stringify(res.body)}`);
  }

  // Query Customer B's history
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/customer/history',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${tokenB}` }
  });
  if (res.status !== 200 || res.body.length !== 0) {
    throw new Error(`TEST 6 Failed: Customer B sees history: ${JSON.stringify(res.body)}`);
  }

  // Customer B attempts to cancel Customer A's booking (P1)
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/customer/slots/P1/cancel',
    method: 'POST',
    headers: { 'Authorization': `Bearer ${tokenB}` }
  });
  if (res.status !== 401 && res.status !== 403) {
    throw new Error(`TEST 6 Failed: Customer B should NOT be able to cancel Customer A's booking! Status=${res.status}`);
  }
  console.log("✅ TEST 6 Passed: Customer B cannot see or alter Customer A's bookings or history.");

  // -------------------------------------------------------------------------
  // TEST 7 — Admin Protection
  // -------------------------------------------------------------------------
  console.log("\n[TEST 7] Admin Protection without Authentication");
  res = await req({ hostname: 'localhost', port: 8080, path: '/api/admin/revenue', method: 'GET' });
  if (res.status !== 401) {
    throw new Error(`TEST 7 Failed: Expected 401 Unauthorized for admin API, got ${res.status}`);
  }
  console.log("✅ TEST 7 Passed: Unauthenticated access to admin endpoints rejected with 401.");

  // -------------------------------------------------------------------------
  // TEST 8 — Admin Login
  // -------------------------------------------------------------------------
  console.log("\n[TEST 8] Admin Login");
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/admin/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { username: 'admin', password: 'admin123' });

  if (res.status !== 200 || !res.body.token) {
    throw new Error(`TEST 8 Failed: Admin login failed, status ${res.status}`);
  }
  const adminToken = res.body.token;
  console.log(`Admin authenticated successfully: Token=${adminToken.substring(0, 8)}...`);
  console.log("✅ TEST 8 Passed: Admin login works.");

  // -------------------------------------------------------------------------
  // TEST 9 — Admin Functionality (Revenue, Bookings, Block P3, Unblock P3)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 9] Admin Functionality");
  // Check revenue
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/admin/revenue',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  if (res.status !== 200 || res.body.totalRevenue < 90) {
    throw new Error(`TEST 9 Failed: Admin revenue incorrect: ${JSON.stringify(res.body)}`);
  }
  console.log(`Admin Revenue: Total=₹${res.body.totalRevenue}, Active=${res.body.activeBookings}`);

  // Block P3
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/admin/slots/P3/block',
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  if (res.status !== 200 || res.body.status !== 'MAINTENANCE') {
    throw new Error(`TEST 9 Failed: Block P3 failed, status ${res.status}`);
  }
  console.log("Slot P3 set to MAINTENANCE.");

  // Customer attempts to book P3 (Expect 409)
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/customer/slots/P3/book',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${tokenA}`
    }
  }, { vehicleNumber: 'KA-01-X-9999', durationHours: 1 });
  if (res.status !== 409) {
    throw new Error(`TEST 9 Failed: Booking maintenance slot should return 409, got ${res.status}`);
  }
  console.log("Customer booking on maintenance slot correctly rejected with 409.");

  // Unblock P3
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/admin/slots/P3/unblock',
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  if (res.status !== 200 || res.body.status !== 'AVAILABLE') {
    throw new Error(`TEST 9 Failed: Unblock P3 failed, status ${res.status}`);
  }
  console.log("Slot P3 unblocked and returned to AVAILABLE.");
  console.log("✅ TEST 9 Passed: Admin revenue, slot blocking, customer rejection, and unblocking verified.");

  // -------------------------------------------------------------------------
  // TEST 10 — Role Isolation
  // -------------------------------------------------------------------------
  console.log("\n[TEST 10] Role Isolation");
  // Customer attempts to call admin API
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/admin/revenue',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${tokenA}` }
  });
  if (res.status !== 401 && res.status !== 403) {
    throw new Error(`TEST 10 Failed: Customer token accessed admin endpoint! Status=${res.status}`);
  }
  console.log("Customer token cannot access admin endpoints (401/403).");
  console.log("✅ TEST 10 Passed: Role isolation enforced.");

  // -------------------------------------------------------------------------
  // TEST 11 — Booking Conflict / Concurrency Race Protection
  // -------------------------------------------------------------------------
  console.log("\n[TEST 11] Booking Conflict");
  // Customer B attempts to book P1 which Customer A already holds
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/customer/slots/P1/book',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${tokenB}`
    }
  }, { vehicleNumber: 'KA-01-B-2002', durationHours: 2 });
  if (res.status !== 409) {
    throw new Error(`TEST 11 Failed: Double-booking should return 409 Conflict, got ${res.status}`);
  }
  console.log("Double booking correctly rejected with 409 Conflict.");
  console.log("✅ TEST 11 Passed: Concurrency lock prevents double booking.");

  // -------------------------------------------------------------------------
  // TEST 12 — Logout
  // -------------------------------------------------------------------------
  console.log("\n[TEST 12] Logout Verification");
  // Customer A logout
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/auth/logout',
    method: 'POST',
    headers: { 'Authorization': `Bearer ${tokenA}` }
  });
  if (res.status !== 204 && res.status !== 200) {
    throw new Error(`TEST 12 Failed: Customer logout failed, status ${res.status}`);
  }

  // Token A should now be invalid
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/customer/bookings',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${tokenA}` }
  });
  if (res.status !== 401) {
    throw new Error(`TEST 12 Failed: Invalidation failed, logged out customer could still query: ${res.status}`);
  }

  // Admin logout
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/admin/logout',
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  if (res.status !== 204 && res.status !== 200) {
    throw new Error(`TEST 12 Failed: Admin logout failed, status ${res.status}`);
  }

  // Admin token should now be invalid
  res = await req({
    hostname: 'localhost',
    port: 8080,
    path: '/api/admin/revenue',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  if (res.status !== 401) {
    throw new Error(`TEST 12 Failed: Admin token still valid after logout!`);
  }
  console.log("Customer and admin sessions successfully invalidated on logout.");
  console.log("✅ TEST 12 Passed: Complete session termination on logout.");

  console.log("\n==================================================");
  console.log("   🎉 ALL 12 ACCEPTANCE TESTS PASSED 100%!       ");
  console.log("==================================================");
}

runTests().catch(err => {
  console.error("\n❌ Acceptance test suite failed:", err);
  process.exit(1);
});
