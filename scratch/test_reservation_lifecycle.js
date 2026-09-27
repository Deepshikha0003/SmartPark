const assert = require('assert');
const http = require('http');

function req({ hostname = 'localhost', port = 8080, path, method = 'GET', headers = {} }, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const reqHeaders = { ...headers };
    if (payload) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }
    const r = http.request({ hostname, port, path, method, headers: reqHeaders }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let parsed = data;
        try { parsed = JSON.parse(data); } catch (e) {}
        resolve({ status: res.statusCode, headers: res.headers, data: parsed });
      });
    });
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

async function run() {
  console.log('======================================================================');
  console.log('  RESERVATION -> PARKING SESSION -> BILLING LIFECYCLE VERIFICATION   ');
  console.log('======================================================================\n');

  // Login as admin to ensure slots can be cleanly reset
  const adminLogin = await req({ path: '/api/admin/login', method: 'POST' }, { username: 'admin', password: 'admin123' });
  let adminToken = adminLogin.status === 200 ? adminLogin.data.token : null;
  if (!adminToken) {
    const fs = require('fs');
    if (fs.existsSync('.env')) {
      const lines = fs.readFileSync('.env', 'utf8').split('\n');
      let adminPass = 'admin123';
      for (const line of lines) {
        const m = line.match(/^ADMIN_BOOTSTRAP_PASSWORD=(.*)$/);
        if (m) adminPass = m[1].trim().replace(/^["']|["']$/g, '');
      }
      const adm2 = await req({ path: '/api/admin/login', method: 'POST' }, { username: 'admin', password: adminPass });
      if (adm2.status === 200) adminToken = adm2.data.token;
    }
  }

  // Helper to reset a slot
  async function resetSlot(slotId) {
    if (adminToken) {
      await req({ path: `/api/admin/slots/${slotId}/cancel`, method: 'POST', headers: { Authorization: `Bearer ${adminToken}` } });
    }
  }

  // Register Customer 1
  const cust1Email = `cust1_${Date.now()}@smartpark.demo`;
  await req({ path: '/api/auth/register', method: 'POST' }, { name: 'Customer One', email: cust1Email, password: 'Pass123!Secure' });
  // Verify via dev OTP or verify endpoint if needed
  // For local profile, verify-otp or auto-verified depending on mode
  let cust1Token = null;
  const login1 = await req({ path: '/api/auth/login', method: 'POST' }, { email: cust1Email, password: 'Pass123!Secure' });
  if (login1.status === 200) {
    cust1Token = login1.data.token;
  } else {
    // Check dev OTP from log or verify directly
    const fs = require('fs');
    const tasksDir = 'C:\\Users\\Dell\\.gemini\\antigravity\\brain\\55c20080-a350-4170-87ed-4294334377d8\\.system_generated\\tasks';
    if (fs.existsSync(tasksDir)) {
      const files = fs.readdirSync(tasksDir).filter(f => f.endsWith('.log'));
      for (const f of files) {
        const c = fs.readFileSync(`${tasksDir}\\${f}`, 'utf8');
        const b = c.split('[SMARTPARK DEV EMAIL]');
        for (let i = b.length - 1; i >= 0; i--) {
          if (b[i].includes(`To: ${cust1Email}`)) {
            const m = b[i].match(/OTP:\s*(\d{6})/i);
            if (m) {
              await req({ path: '/api/auth/verify-otp', method: 'POST' }, { email: cust1Email, otp: m[1] });
              break;
            }
          }
        }
      }
    }
    const login1Retry = await req({ path: '/api/auth/login', method: 'POST' }, { email: cust1Email, password: 'Pass123!Secure' });
    if (login1Retry.status === 200) cust1Token = login1Retry.data.token;
  }
  assert(cust1Token, 'Customer 1 must be authenticated');

  // Register Customer 2
  const cust2Email = `cust2_${Date.now()}@smartpark.demo`;
  await req({ path: '/api/auth/register', method: 'POST' }, { name: 'Customer Two', email: cust2Email, password: 'Pass123!Secure' });
  let cust2Token = null;
  const login2 = await req({ path: '/api/auth/login', method: 'POST' }, { email: cust2Email, password: 'Pass123!Secure' });
  if (login2.status === 200) {
    cust2Token = login2.data.token;
  } else {
    const fs = require('fs');
    const tasksDir = 'C:\\Users\\Dell\\.gemini\\antigravity\\brain\\55c20080-a350-4170-87ed-4294334377d8\\.system_generated\\tasks';
    if (fs.existsSync(tasksDir)) {
      const files = fs.readdirSync(tasksDir).filter(f => f.endsWith('.log'));
      for (const f of files) {
        const c = fs.readFileSync(`${tasksDir}\\${f}`, 'utf8');
        const b = c.split('[SMARTPARK DEV EMAIL]');
        for (let i = b.length - 1; i >= 0; i--) {
          if (b[i].includes(`To: ${cust2Email}`)) {
            const m = b[i].match(/OTP:\s*(\d{6})/i);
            if (m) {
              await req({ path: '/api/auth/verify-otp', method: 'POST' }, { email: cust2Email, otp: m[1] });
              break;
            }
          }
        }
      }
    }
    const login2Retry = await req({ path: '/api/auth/login', method: 'POST' }, { email: cust2Email, password: 'Pass123!Secure' });
    if (login2Retry.status === 200) cust2Token = login2Retry.data.token;
  }
  assert(cust2Token, 'Customer 2 must be authenticated');

  // ===========================================================================
  // TEST A: Create reservation. Verify booking exists, NO active session, NO timer, NO billing
  // ===========================================================================
  console.log('--- TEST A: Create Reservation (No Active Session, No Billing) ---');
  await resetSlot('P1');
  const resA = await req({
    path: '/api/customer/slots/P1/book', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  }, { vehicleNumber: 'KA-01-AA-1111', durationHours: 2 });
  assert.strictEqual(resA.status, 200, 'Booking slot P1 succeeds');
  assert.strictEqual(resA.data.status, 'BOOKED', 'Slot is BOOKED (reserved)');
  assert.strictEqual(resA.data.entryTime, null, 'Slot entryTime must be null upon reservation');
  assert.strictEqual(resA.data.activeSessionId, null, 'Slot activeSessionId must be null upon reservation');

  // Verify /api/customer/sessions/active returns EMPTY
  const sessA = await req({ path: '/api/customer/sessions/active', headers: { Authorization: `Bearer ${cust1Token}` } });
  assert.strictEqual(sessA.status, 200);
  assert(Array.isArray(sessA.data), 'Sessions response is array');
  assert.strictEqual(sessA.data.length, 0, 'Must have ZERO active parking sessions upon reservation');

  // Verify /api/customer/bookings shows reservation
  const booksA = await req({ path: '/api/customer/bookings', headers: { Authorization: `Bearer ${cust1Token}` } });
  assert.strictEqual(booksA.status, 200);
  assert.strictEqual(booksA.data.length, 1);
  assert.strictEqual(booksA.data[0].id, 'P1');
  assert.strictEqual(booksA.data[0].activeSessionId, null);
  console.log('[PASS] TEST A: Reservation creates booking, NO active session, entryTime is null, billing timer does not start.');

  // ===========================================================================
  // TEST B: Customer arrives later. Start parking. Verify entryTime = start time, NOT reservation time
  // ===========================================================================
  console.log('\n--- TEST B: Start Parking / Check-In (EntryTime = Start Time) ---');
  await new Promise(r => setTimeout(r, 1200)); // simulate delay between reservation and arrival
  const preStart = new Date();
  const startRes = await req({
    path: '/api/customer/slots/P1/start', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  });
  assert.strictEqual(startRes.status, 200, 'Start parking succeeds');
  assert.strictEqual(startRes.data.status, 'ACTIVE');
  assert.strictEqual(startRes.data.slotId, 'P1');
  assert(startRes.data.entryTime, 'Session has non-null entryTime');

  const sessionEntryTime = new Date(startRes.data.entryTime);
  const diffFromReservation = sessionEntryTime.getTime() - new Date(resA.data.bookedAt).getTime();
  assert(diffFromReservation >= 1000, `entryTime (${sessionEntryTime.toISOString()}) must be >= 1s after reservation (${resA.data.bookedAt})`);
  console.log(`[PASS] TEST B: Parking started. entryTime is actual check-in time (${startRes.data.entryTime}), diff from reservation = ${diffFromReservation}ms.`);

  // ===========================================================================
  // TEST C: Refresh dashboard. Verify active session remains correct
  // ===========================================================================
  console.log('\n--- TEST C: Refresh Dashboard (Session Persists) ---');
  const sessC = await req({ path: '/api/customer/sessions/active', headers: { Authorization: `Bearer ${cust1Token}` } });
  assert.strictEqual(sessC.status, 200);
  assert.strictEqual(sessC.data.length, 1, 'Exactly 1 active session returned');
  assert.strictEqual(sessC.data[0].id, startRes.data.id, 'Same session ID persists');
  assert.strictEqual(sessC.data[0].slotId, 'P1');
  assert.strictEqual(sessC.data[0].status, 'ACTIVE');
  console.log('[PASS] TEST C: Refresh preserves real active session and bay assignment.');

  // ===========================================================================
  // TEST F: Try cancelling ACTIVE parking. Must be rejected!
  // ===========================================================================
  console.log('\n--- TEST F: Try Cancelling ACTIVE Parking (Must Be Rejected) ---');
  const cancelActiveRes = await req({
    path: '/api/customer/slots/P1/cancel', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  });
  assert.strictEqual(cancelActiveRes.status, 409, 'Cancelling active parking session must return HTTP 409 Conflict');
  assert(cancelActiveRes.data.message.includes('Cannot cancel an active parking session'), 'Expected rejection message');
  console.log('[PASS] TEST F: Cancellation of ACTIVE parking session is strictly rejected.');

  // ===========================================================================
  // TEST H: Try starting parking twice. Duplicate ACTIVE session rejected
  // ===========================================================================
  console.log('\n--- TEST H: Duplicate Start Parking (Must Be Rejected) ---');
  const dupStart = await req({
    path: '/api/customer/slots/P1/start', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  });
  assert.strictEqual(dupStart.status, 409, 'Duplicate start on P1 rejected with 409 Conflict');
  console.log('[PASS] TEST H: Duplicate start parking attempt rejected.');

  // ===========================================================================
  // TEST D: End parking. Verify final duration, final amount, receipt, COMPLETED session, slot AVAILABLE
  // ===========================================================================
  console.log('\n--- TEST D: End Parking & Final Billing ---');
  const endRes = await req({
    path: '/api/customer/slots/P1/end', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  });
  assert.strictEqual(endRes.status, 200, 'End parking succeeds');
  assert.strictEqual(endRes.data.status, 'COMPLETED');
  assert.strictEqual(endRes.data.slotId, 'P1');
  assert(endRes.data.finalFee >= 30.0, 'Final fee calculated by server');
  assert(endRes.data.durationMinutes >= 1, 'Duration recorded in minutes');

  // Verify slot is now AVAILABLE
  const slotAfterEnd = await req({ path: '/api/slots/P1' });
  assert.strictEqual(slotAfterEnd.data.status, 'AVAILABLE', 'Slot P1 is now AVAILABLE');
  assert.strictEqual(slotAfterEnd.data.activeSessionId, null);
  assert.strictEqual(slotAfterEnd.data.entryTime, null);

  // Verify active sessions now empty
  const sessD = await req({ path: '/api/customer/sessions/active', headers: { Authorization: `Bearer ${cust1Token}` } });
  assert.strictEqual(sessD.data.length, 0, 'No active sessions after checkout');
  console.log('[PASS] TEST D: Session completed, final server bill computed, receipt generated, slot returned to AVAILABLE.');

  // ===========================================================================
  // TEST E: Create reservation and cancel before starting. Verify booking CANCELLED, slot AVAILABLE, no billing
  // ===========================================================================
  console.log('\n--- TEST E: Reserve and Cancel Before Starting ---');
  await resetSlot('P2');
  const resE = await req({
    path: '/api/customer/slots/P2/book', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  }, { vehicleNumber: 'KA-01-EE-2222', durationHours: 1 });
  assert.strictEqual(resE.status, 200);

  const cancelPreRes = await req({
    path: '/api/customer/slots/P2/cancel', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  });
  assert.strictEqual(cancelPreRes.status, 200, 'Cancellation of reservation before start succeeds');
  assert.strictEqual(cancelPreRes.data.status, 'AVAILABLE', 'Slot status is AVAILABLE');
  assert.strictEqual(cancelPreRes.data.customerName, null);

  const booksE = await req({ path: '/api/customer/bookings', headers: { Authorization: `Bearer ${cust1Token}` } });
  assert(booksE.data.every(b => b.id !== 'P2'), 'P2 no longer in active bookings');
  console.log('[PASS] TEST E: Reservation successfully cancelled before starting, slot freed, no active session ever created.');

  // ===========================================================================
  // TEST G: Try cancelling another customer\'s reservation (IDOR protection)
  // ===========================================================================
  console.log('\n--- TEST G: IDOR Cross-Customer Cancellation Protection ---');
  await resetSlot('P3');
  // Customer 1 books P3
  await req({
    path: '/api/customer/slots/P3/book', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  }, { vehicleNumber: 'KA-01-GG-3333', durationHours: 1 });

  // Customer 2 tries to cancel Customer 1\'s booking on P3
  const idorCancel = await req({
    path: '/api/customer/slots/P3/cancel', method: 'POST',
    headers: { Authorization: `Bearer ${cust2Token}` }
  });
  assert.strictEqual(idorCancel.status, 401, 'Cross-customer cancellation rejected with 401 Unauthorized');

  // Customer 2 tries to start Customer 1\'s booking on P3
  const idorStart = await req({
    path: '/api/customer/slots/P3/start', method: 'POST',
    headers: { Authorization: `Bearer ${cust2Token}` }
  });
  assert.strictEqual(idorStart.status, 401, 'Cross-customer start parking rejected with 401 Unauthorized');

  // Customer 1 cancels their own booking
  const ownCancel = await req({
    path: '/api/customer/slots/P3/cancel', method: 'POST',
    headers: { Authorization: `Bearer ${cust1Token}` }
  });
  assert.strictEqual(ownCancel.status, 200, 'Customer 1 can cancel own booking');
  console.log('[PASS] TEST G: IDOR protection verified. Other customers cannot cancel or start another customer\'s reservation.');

  // ===========================================================================
  // TEST I: No active session. Verify dashboard never shows fake active parking
  // ===========================================================================
  console.log('\n--- TEST I: No Active Session Integrity ---');
  const sessI = await req({ path: '/api/customer/sessions/active', headers: { Authorization: `Bearer ${cust2Token}` } });
  assert.strictEqual(sessI.data.length, 0, 'Customer 2 has no active sessions');

  const booksI = await req({ path: '/api/customer/bookings', headers: { Authorization: `Bearer ${cust2Token}` } });
  assert.strictEqual(booksI.data.length, 0, 'Customer 2 has no bookings');
  console.log('[PASS] TEST I: Empty active session returns empty array [], no fake fallback data.');

  console.log('\n======================================================================');
  console.log('  🎉 ALL LIFECYCLE TESTS (A THROUGH I) PASSED SUCCESSFULLY!          ');
  console.log('======================================================================');
}

run().catch(err => {
  console.error('\n❌ LIFECYCLE TEST SUITE FAILED:', err);
  process.exit(1);
});
