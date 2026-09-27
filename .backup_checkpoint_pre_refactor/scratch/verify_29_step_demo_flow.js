const { spawn } = require('child_process');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromeUserData = 'C:\\Smartpark\\.chrome_demo29_profile';

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.callbacks = new Map();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = err => reject(err);
      this.ws.onmessage = evt => {
        const msg = JSON.parse(evt.data.toString());
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) cb.reject(new Error(msg.error.message));
          else cb.resolve(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = this.id++;
      this.callbacks.set(msgId, { resolve, reject });
      this.ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return res.result ? res.result.value : null;
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run29StepVerification() {
  console.log('=====================================================');
  console.log('      SMARTPARK 29-STEP REAL BROWSER DEMO FLOW       ');
  console.log('=====================================================');

  if (fs.existsSync(chromeUserData)) {
    try { fs.rmSync(chromeUserData, { recursive: true, force: true }); } catch (e) {}
  }

  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9222',
    `--user-data-dir=${chromeUserData}`,
    '--window-size=1280,800',
    'http://localhost:8080/'
  ]);

  await sleep(2500);

  try {
    const listRes = await fetch('http://127.0.0.1:9222/json');
    const tabs = await listRes.json();
    const pageTab = tabs.find(t => t.type === 'page');
    const wsUrl = pageTab.webSocketDebuggerUrl;
    const cdp = new CdpClient(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // 1. Open landing page
    console.log('[STEP 1] Open landing page (http://localhost:8080/)...');
    await cdp.send('Page.navigate', { url: 'http://localhost:8080/' });
    await sleep(1500);
    const landingActive = await cdp.evaluate(`document.getElementById('view-public').classList.contains('active')`);
    console.log('-> Landing active:', landingActive);
    if (!landingActive) throw new Error('Step 1 failed: Landing page not active');

    // 2. Register customer
    const user1Email = `cust1_${Date.now()}@smartpark.demo`;
    console.log(`[STEP 2] Register customer (${user1Email})...`);
    await cdp.send('Page.navigate', { url: 'http://localhost:8080/register' });
    await sleep(1000);
    await cdp.evaluate(`
      document.getElementById('custRegName').value = 'Customer One';
      document.getElementById('custRegEmail').value = '${user1Email}';
      document.getElementById('custRegPassword').value = 'pass1234';
      document.getElementById('custRegBtn').click();
    `);
    await sleep(2000);

    // 3 & 4. Login and Customer dashboard opens
    console.log('[STEP 3 & 4] Customer dashboard opens after registration/auth...');
    const custViewActive = await cdp.evaluate(`document.getElementById('view-customer-area').classList.contains('active')`);
    const custToken = await cdp.evaluate(`Session.getCustomerToken()`);
    console.log('-> Customer dashboard active:', custViewActive, 'Token:', !!custToken);
    if (!custViewActive || !custToken) throw new Error('Step 3/4 failed');

    // 5. View parking slots
    console.log('[STEP 5] View parking slots...');
    await cdp.evaluate(`CustomerApp.nav('cust-parking', '/customer/parking')`);
    await sleep(1000);
    const slotsCount = await cdp.evaluate(`document.querySelectorAll('#custFullSlotsGrid .slot-card').length`);
    console.log('-> Visible slot cards:', slotsCount);
    if (slotsCount !== 8) throw new Error('Step 5 failed: 8 slot cards expected');

    // Dynamically find available slot
    const targetSlot = await cdp.evaluate(`
      (async () => {
        const slots = await Api.getPublicSlots();
        const avail = slots.find(s => s.status === 'AVAILABLE');
        return avail ? avail.id : null;
      })()
    `);
    console.log('-> Found available target slot:', targetSlot);
    if (!targetSlot) throw new Error('No available slot found for testing');

    // 6. Select available slot
    console.log(`[STEP 6] Select available slot (${targetSlot})...`);
    await cdp.evaluate(`CustomerApp.openBookingModal('${targetSlot}')`);
    await sleep(800);
    const modalActive = await cdp.evaluate(`document.getElementById('bookingModal').classList.contains('active')`);
    console.log('-> Booking modal active:', modalActive);
    if (!modalActive) throw new Error('Step 6 failed');

    // 7. Select duration
    console.log('[STEP 7] Select duration (2 Hours)...');
    await cdp.evaluate(`
      document.getElementById('bookVehicle').value = 'DL-01-SP-2026';
      document.getElementById('bookDuration').value = '2';
      CustomerApp.updatePriceCalculation();
    `);
    const feeText = await cdp.evaluate(`document.getElementById('bookCalculatedFee').innerText`);
    console.log('-> Fee calculated dynamically:', feeText);
    if (feeText !== '₹60') throw new Error('Step 7 failed: Fee should be ₹60');

    // 8. Confirm booking
    console.log('[STEP 8] Confirm booking...');
    await cdp.evaluate(`document.getElementById('bookSubmitBtn').click()`);
    await sleep(2000);

    // 9. Booking ID appears
    console.log('[STEP 9] Booking ID / Reference appears on receipt...');
    const receiptActive = await cdp.evaluate(`document.getElementById('receiptModal').classList.contains('active')`);
    const refId = await cdp.evaluate(`document.getElementById('receiptRefId').innerText`);
    console.log('-> Receipt active:', receiptActive, 'Reference:', refId);
    if (!receiptActive || !refId.includes(`BK-${targetSlot}`)) throw new Error('Step 9 failed');

    // 10. Refresh browser
    console.log('[STEP 10] Refresh browser...');
    await cdp.send('Page.reload');
    await sleep(2500);

    // 11. Booking remains
    console.log('[STEP 11] Verify booking remains in database across refresh...');
    const slotStatusAfterReload = await cdp.evaluate(`
      (async () => {
        const slots = await Api.getPublicSlots();
        const s = slots.find(s => s.id === '${targetSlot}');
        return s ? s.status : null;
      })()
    `);
    console.log(`-> Slot ${targetSlot} status after reload:`, slotStatusAfterReload);
    if (slotStatusAfterReload !== 'BOOKED') throw new Error(`Step 11 failed: ${targetSlot} should remain BOOKED`);

    // 12. Open My Bookings
    console.log('[STEP 12] Open My Bookings (/customer/bookings)...');
    await cdp.evaluate(`CustomerApp.nav('cust-bookings', '/customer/bookings')`);
    await sleep(1500);

    // 13. Booking appears
    console.log('[STEP 13] Verify booking appears in My Bookings list...');
    const activeBookingsCount = await cdp.evaluate(`document.querySelectorAll('#custActiveBookingsContainer .card').length`);
    console.log('-> Customer active bookings visible:', activeBookingsCount);
    if (activeBookingsCount < 1) throw new Error('Step 13 failed: active booking missing');

    // 14. Logout
    console.log('[STEP 14] Logout customer...');
    await cdp.evaluate(`Auth.logoutCustomer()`);
    await sleep(1000);
    const tokenCleared = await cdp.evaluate(`!Session.getCustomerToken()`);
    console.log('-> Customer logged out, token cleared:', tokenCleared);

    // 15. Login again
    console.log('[STEP 15] Login again with Customer One credentials...');
    await cdp.send('Page.navigate', { url: 'http://localhost:8080/login' });
    await sleep(1000);
    await cdp.evaluate(`
      document.getElementById('custLoginEmail').value = '${user1Email}';
      document.getElementById('custLoginPassword').value = 'pass1234';
      document.getElementById('custLoginBtn').click();
    `);
    await sleep(2000);

    // 16. Booking still belongs to that customer
    console.log('[STEP 16] Verify booking still belongs to Customer One...');
    await cdp.evaluate(`CustomerApp.nav('cust-bookings', '/customer/bookings')`);
    await sleep(1000);
    const cust1Bookings = await cdp.evaluate(`document.querySelectorAll('#custActiveBookingsContainer .card').length`);
    console.log('-> Customer One still owns booking:', cust1Bookings >= 1);
    if (cust1Bookings < 1) throw new Error('Step 16 failed');

    // 17. Register/login second customer
    const user2Email = `cust2_${Date.now()}@smartpark.demo`;
    console.log(`[STEP 17] Logout and Register second customer (${user2Email})...`);
    await cdp.evaluate(`Auth.logoutCustomer()`);
    await sleep(1000);
    await cdp.send('Page.navigate', { url: 'http://localhost:8080/register' });
    await sleep(1000);
    await cdp.evaluate(`
      document.getElementById('custRegName').value = 'Customer Two';
      document.getElementById('custRegEmail').value = '${user2Email}';
      document.getElementById('custRegPassword').value = 'pass5678';
      document.getElementById('custRegBtn').click();
    `);
    await sleep(2000);

    // 18. Verify second customer cannot see first customer's private booking
    console.log('[STEP 18] Verify Customer Two cannot see Customer One\'s private booking...');
    await cdp.evaluate(`CustomerApp.nav('cust-bookings', '/customer/bookings')`);
    await sleep(1000);
    const cust2Bookings = await cdp.evaluate(`document.querySelectorAll('#custActiveBookingsContainer .card').length`);
    const cust2EmptyMsg = await cdp.evaluate(`document.getElementById('custActiveBookingsContainer').innerText`);
    console.log('-> Customer Two active bookings count:', cust2Bookings, 'Message:', cust2EmptyMsg.trim());
    if (cust2Bookings !== 0) throw new Error('Step 18 failed: Customer data isolation breach!');

    // 19. Logout
    console.log('[STEP 19] Logout Customer Two...');
    await cdp.evaluate(`Auth.logoutCustomer()`);
    await sleep(1000);

    // 20. Open admin login
    console.log('[STEP 20] Open admin login (/admin/login)...');
    await cdp.send('Page.navigate', { url: 'http://localhost:8080/admin/login' });
    await sleep(1000);
    const adminLoginActive = await cdp.evaluate(`document.getElementById('view-admin-login').classList.contains('active')`);
    console.log('-> Admin login view active:', adminLoginActive);
    if (!adminLoginActive) throw new Error('Step 20 failed');

    // 21. Login as admin
    console.log('[STEP 21] Login as admin (admin / admin123)...');
    await cdp.evaluate(`
      document.getElementById('adminLoginUser').value = 'admin';
      document.getElementById('adminLoginPass').value = 'admin123';
      document.getElementById('adminLoginBtn').click();
    `);
    await sleep(2000);

    // 22. View dashboard
    console.log('[STEP 22] View admin dashboard (/admin/dashboard)...');
    const adminAreaActive = await cdp.evaluate(`document.getElementById('view-admin-area').classList.contains('active')`);
    const adminTotalSlots = await cdp.evaluate(`document.getElementById('admKpiTotal').innerText`);
    console.log('-> Admin console active:', adminAreaActive, 'Total slots:', adminTotalSlots);
    if (!adminAreaActive || adminTotalSlots !== '8') throw new Error('Step 22 failed');

    // 23. View booking
    console.log('[STEP 23] View bookings in admin console...');
    await cdp.evaluate(`AdminApp.nav('admin-bookings', '/admin/bookings')`);
    await sleep(1000);
    const adminBookingsCount = await cdp.evaluate(`document.querySelectorAll('#admBookingsTableBody tr').length`);
    console.log('-> Admin sees active bookings:', adminBookingsCount >= 1);
    if (adminBookingsCount < 1) throw new Error('Step 23 failed');

    // 24. View customer
    console.log('[STEP 24] View registered customers list...');
    await cdp.evaluate(`AdminApp.nav('admin-customers', '/admin/customers')`);
    await sleep(1000);
    const adminCustomersCount = await cdp.evaluate(`document.querySelectorAll('#admCustomersTableBody tr').length`);
    console.log('-> Admin registered customers count:', adminCustomersCount >= 2);
    if (adminCustomersCount < 2) throw new Error('Step 24 failed');

    // 25. Block a slot
    const blockSlotId = await cdp.evaluate(`
      (async () => {
        const slots = await Api.getPublicSlots();
        const avail = slots.find(s => s.status === 'AVAILABLE');
        return avail ? avail.id : 'P8';
      })()
    `);
    console.log(`[STEP 25] Block slot ${blockSlotId} for maintenance...`);
    await cdp.evaluate(`AdminApp.nav('admin-slots', '/admin/slots')`);
    await sleep(1000);
    const blockRes = await cdp.evaluate(`
      (async () => {
        const token = Session.getAdminToken();
        const res = await Api.adminBlockSlot('${blockSlotId}', token);
        await AdminApp.refreshCurrentView();
        return res.status;
      })()
    `);
    console.log(`-> Slot ${blockSlotId} status after block:`, blockRes);
    if (blockRes !== 'MAINTENANCE') throw new Error('Step 25 failed');

    // 26. Verify customer cannot book blocked slot
    console.log(`[STEP 26] Verify customer cannot book maintenance slot ${blockSlotId} (expecting 409 Conflict)...`);
    const custConflict = await cdp.evaluate(`
      (async () => {
        try {
          await Api.req('/api/slots/${blockSlotId}/book', {
            method: 'POST',
            body: JSON.stringify({ customerName: 'Test', vehicleNumber: 'TN-01-9999', durationHours: 1 })
          });
          return 'BOOKED_UNEXPECTEDLY';
        } catch(err) {
          return err.status;
        }
      })()
    `);
    console.log(`-> Customer booking on ${blockSlotId} rejected with status:`, custConflict);
    if (custConflict !== 409) throw new Error('Step 26 failed: Expected 409 Conflict');

    // 27. Unblock slot
    console.log(`[STEP 27] Unblock slot ${blockSlotId} back to AVAILABLE...`);
    const unblockRes = await cdp.evaluate(`
      (async () => {
        const token = Session.getAdminToken();
        const res = await Api.adminUnblockSlot('${blockSlotId}', token);
        await AdminApp.refreshCurrentView();
        return res.status;
      })()
    `);
    console.log(`-> Slot ${blockSlotId} status after unblock:`, unblockRes);
    if (unblockRes !== 'AVAILABLE') throw new Error('Step 27 failed');

    // 28. Logout admin
    console.log('[STEP 28] Logout admin...');
    await cdp.evaluate(`Auth.logoutAdmin()`);
    await sleep(1000);
    const adminTokenCleared = await cdp.evaluate(`!Session.getAdminToken()`);
    console.log('-> Admin logged out, token cleared:', adminTokenCleared);

    // 29. Verify admin pages/API cannot be accessed as customer
    console.log('[STEP 29] Verify admin API cannot be accessed without valid admin token...');
    const adminApiReject = await cdp.evaluate(`
      (async () => {
        try {
          await Api.req('/api/admin/revenue');
          return 'ACCESSED_UNEXPECTEDLY';
        } catch(err) {
          return err.status;
        }
      })()
    `);
    console.log('-> Unauthenticated call to /api/admin/revenue rejected with status:', adminApiReject);
    if (adminApiReject !== 401) throw new Error('Step 29 failed: Expected 401 Unauthorized');

    console.log('\n=====================================================');
    console.log('  🎉 ALL 29 DEMO STEPS VERIFIED IN REAL BROWSER!     ');
    console.log('=====================================================');
    cdp.close();
  } finally {
    chromeProc.kill();
  }
}

run29StepVerification().catch(err => {
  console.error('\n❌ Verification Failed:', err);
  process.exit(1);
});
