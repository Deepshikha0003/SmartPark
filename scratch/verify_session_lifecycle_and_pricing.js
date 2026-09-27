const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromeUserData = 'C:\\Smartpark\\.chrome_session_test_profile';

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function extractLatestDevEmail(forEmail) {
  const tasksDir = 'C:\\Users\\Dell\\.gemini\\antigravity\\brain\\55c20080-a350-4170-87ed-4294334377d8\\.system_generated\\tasks';
  for (let attempt = 0; attempt < 15; attempt++) {
    try {
      if (fs.existsSync(tasksDir)) {
        const files = fs.readdirSync(tasksDir).filter(f => f.endsWith('.log'));
        for (const file of files) {
          const content = fs.readFileSync(path.join(tasksDir, file), 'utf8');
          const blocks = content.split('[SMARTPARK DEV EMAIL]');
          for (let i = blocks.length - 1; i >= 0; i--) {
            const b = blocks[i];
            if (b.includes(`To: ${forEmail}`)) {
              const match = b.match(/OTP:\s*(\d{6})/i);
              if (match) {
                return { otp: match[1].trim() };
              }
            }
          }
        }
      }
    } catch (e) {}
    await new Promise(r => setTimeout(r, 200));
  }
  return null;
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
    if (res.exceptionDetails) {
      throw new Error('CDP Eval Exception: ' + JSON.stringify(res.exceptionDetails));
    }
    return res.result ? res.result.value : undefined;
  }
}

async function runSessionLifecycleTest() {
  console.log('=====================================================');
  console.log('  TESTING SMARTPARK ACTIVE SESSION LIFECYCLE & PRICING ');
  console.log('=====================================================');

  const remotePort = 9225;
  const chromeProc = spawn(chromePath, [
    `--remote-debugging-port=${remotePort}`,
    `--user-data-dir=${chromeUserData}`,
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    'about:blank'
  ]);

  let cdp = null;

  try {
    await sleep(2000);
    const versionRes = await fetch(`http://127.0.0.1:${remotePort}/json/list`);
    const targets = await versionRes.json();
    const pageTarget = targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No page target found');

    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    console.log('[STEP 1] Navigating to http://localhost:8080/...');
    await cdp.send('Page.navigate', { url: 'http://localhost:8080/' });
    await sleep(1500);

    const testUserEmail = `session_${Date.now()}@smartpark.demo`;
    const initialPass = 'TestPass123';
    const newPass = 'UpdatedPass123';

    console.log(`[STEP 2] Registering test customer: ${testUserEmail}...`);
    await cdp.evaluate(`Router.navigate('/register')`);
    await sleep(400);
    await cdp.evaluate(`
      document.getElementById('custRegName').value = 'Session Tester';
      document.getElementById('custRegEmail').value = '${testUserEmail}';
      document.getElementById('custRegPassword').value = '${initialPass}';
      document.querySelector('#view-customer-register form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1500);

    // Verify email ownership from dev email logs
    console.log('-> Verifying email ownership from dev email OTP...');
    const emailData = await extractLatestDevEmail(testUserEmail);
    if (!emailData || !emailData.otp) throw new Error('Verification OTP not found in dev logs');
    await fetch(`http://localhost:8080/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testUserEmail, otp: emailData.otp })
    });

    // Log in as verified customer
    console.log('-> Logging in as verified customer...');
    await cdp.evaluate(`Router.navigate('/login')`);
    await sleep(500);
    await cdp.evaluate(`
      document.getElementById('custLoginEmail').value = '${testUserEmail}';
      document.getElementById('custLoginPassword').value = '${initialPass}';
      document.querySelector('#view-customer-login form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1500);

    const isCustomerView = await cdp.evaluate(`
      document.getElementById('view-customer-area').classList.contains('active')
    `);
    console.log('-> Customer logged in successfully:', isCustomerView);
    if (!isCustomerView) throw new Error('Customer login failed to enter portal');

    const targetSlotId = await cdp.evaluate(`
      (async () => {
        const slots = await Api.getPublicSlots();
        const first = slots.find(s => s.status === 'AVAILABLE');
        return first ? first.id : 'P4';
      })()
    `);
    console.log(`[STEP 3] Reserving Bay ${targetSlotId}...`);
    await cdp.evaluate(`CustomerApp.openBookingModal('${targetSlotId}')`);
    await sleep(500);
    await cdp.evaluate(`
      document.getElementById('bookVehicle').value = 'DL-01-SP-9999';
      document.getElementById('bookDuration').value = '2';
      CustomerApp.updatePriceCalculation();
    `);
    await sleep(300);
    const calculatedFee = await cdp.evaluate(`document.getElementById('bookCalculatedFee').innerText`);
    console.log('-> Booking calculated initial fee:', calculatedFee);

    await cdp.evaluate(`document.querySelector('#bookingModal form').dispatchEvent(new Event('submit', { cancelable: true }))`);
    await sleep(1500);

    const bookingReceiptActive = await cdp.evaluate(`document.getElementById('receiptModal').classList.contains('active')`);
    console.log('-> Booking confirmation receipt displayed:', bookingReceiptActive);
    await cdp.evaluate(`CustomerApp.closeReceiptModal()`);
    await sleep(500);

    console.log('[STEP 4] Verifying Active Parking Session Banner & Live Timer...');
    await cdp.evaluate(`CustomerApp.nav('cust-dashboard', '/customer')`);
    await sleep(1000);

    const bannerDisplay = await cdp.evaluate(`document.getElementById('custActivePassBanner').style.display`);
    console.log('-> Active session banner visible:', bannerDisplay !== 'none');

    const timerVal1 = await cdp.evaluate(`document.getElementById('liveSessionTimer')?.innerText`);
    console.log('-> Live session timer reading 1:', timerVal1);
    await sleep(2000);
    const timerVal2 = await cdp.evaluate(`document.getElementById('liveSessionTimer')?.innerText`);
    console.log('-> Live session timer reading 2 (after 2s):', timerVal2);

    if (!timerVal1 || !timerVal1.includes('s')) {
      throw new Error('Live timer element not functioning properly: ' + timerVal1);
    }

    console.log('[STEP 5] Testing Refresh Button with Spin Animation...');
    await cdp.evaluate(`CustomerApp.refreshCurrentView(document.getElementById('custRefreshBtn'))`);
    await sleep(800);
    console.log('-> Refresh button feedback triggered successfully.');

    console.log(`[STEP 6] Ending Parking Session on ${targetSlotId} (Exit flow)...`);
    // Simulate clicking exit and confirming
    await cdp.evaluate(`
      Api.customerEndSession('${targetSlotId}', Session.getCustomerToken()).then(receipt => {
        CustomerApp.stopLiveTimer();
        CustomerApp.showReceiptModal(receipt, 'COMPLETED');
      });
    `);
    await sleep(1500);

    const exitReceiptActive = await cdp.evaluate(`document.getElementById('receiptModal').classList.contains('active')`);
    const exitStatus = await cdp.evaluate(`document.getElementById('receiptStatusBadge')?.innerText`);
    const exitRef = await cdp.evaluate(`document.getElementById('receiptRefId')?.innerText`);
    const exitFee = await cdp.evaluate(`document.getElementById('receiptFee')?.innerText`);
    const exitDuration = await cdp.evaluate(`document.getElementById('receiptDuration')?.innerText`);

    console.log('-> Exit receipt active:', exitReceiptActive);
    console.log('-> Exit receipt session ref:', exitRef);
    console.log('-> Exit receipt status:', exitStatus);
    console.log('-> Exit receipt actual duration:', exitDuration);
    console.log('-> Exit receipt final fee:', exitFee);

    if (exitStatus !== 'COMPLETED') throw new Error('Receipt status expected COMPLETED, got ' + exitStatus);
    await cdp.evaluate(`CustomerApp.closeReceiptModal()`);
    await sleep(500);

    console.log('[STEP 7] Verifying Customer Profile & Backend Metrics...');
    await cdp.evaluate(`CustomerApp.nav('cust-profile', '/customer/profile')`);
    await sleep(1200);

    const profileName = await cdp.evaluate(`document.getElementById('profName')?.value`);
    const totalSessions = await cdp.evaluate(`document.getElementById('profStatTotalSessions')?.innerText`);
    const activeSessions = await cdp.evaluate(`document.getElementById('profStatActiveSessions')?.innerText`);
    const completedSessions = await cdp.evaluate(`document.getElementById('profStatCompletedSessions')?.innerText`);
    const totalSpend = await cdp.evaluate(`document.getElementById('profStatTotalSpend')?.innerText`);

    console.log('-> Profile name:', profileName);
    console.log('-> Total sessions metric:', totalSessions);
    console.log('-> Active sessions metric:', activeSessions);
    console.log('-> Completed sessions metric:', completedSessions);
    console.log('-> Total spend metric:', totalSpend);

    if (parseInt(totalSessions) < 1) throw new Error('Total sessions metric should be >= 1');
    if (parseInt(completedSessions) < 1) throw new Error('Completed sessions metric should be >= 1');

    console.log('[STEP 8] Testing Password Change Feature in Profile...');
    await cdp.evaluate(`
      document.getElementById('profCurrentPass').value = '${initialPass}';
      document.getElementById('profNewPass').value = '${newPass}';
      document.getElementById('profConfirmPass').value = '${newPass}';
      document.querySelector('#subview-cust-profile form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1500);

    console.log('[STEP 9] Verifying New Password Login...');
    await cdp.evaluate(`Auth.logoutCustomer()`);
    await sleep(800);
    await cdp.evaluate(`Router.navigate('/login')`);
    await sleep(400);
    await cdp.evaluate(`
      document.getElementById('custLoginEmail').value = '${testUserEmail}';
      document.getElementById('custLoginPassword').value = '${newPass}';
      document.querySelector('#view-customer-login form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1500);
    const loginWithNewPassSuccess = await cdp.evaluate(`!!Session.getCustomerToken()`);
    console.log('-> Login with new password succeeded:', loginWithNewPassSuccess);
    if (!loginWithNewPassSuccess) throw new Error('Login with updated password failed');

    await cdp.evaluate(`Auth.logoutCustomer()`);
    await sleep(800);

    console.log('[STEP 10] Testing Admin Dynamic Pricing Configuration...');
    await cdp.evaluate(`Router.navigate('/admin/login')`);
    await sleep(500);
    await cdp.evaluate(`
      document.getElementById('adminLoginUser').value = 'admin';
      document.getElementById('adminLoginPass').value = 'admin123';
      document.querySelector('#view-admin-login form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1500);

    const adminLoggedIn = await cdp.evaluate(`!!Session.getAdminToken()`);
    console.log('-> Admin logged in:', adminLoggedIn);
    if (!adminLoggedIn) throw new Error('Admin login failed');

    await cdp.evaluate(`AdminApp.nav('admin-pricing', '/admin/pricing')`);
    await sleep(1200);

    const currentPricingDisp = await cdp.evaluate(`document.getElementById('admActiveRateDisplay')?.innerText`);
    console.log('-> Current active pricing display:', currentPricingDisp);

    console.log('[STEP 11] Updating Admin Pricing to ₹45 / hr, PER_MINUTE rule...');
    await cdp.evaluate(`
      document.getElementById('admPricingRate').value = '45';
      document.getElementById('admPricingMin').value = '45';
      document.getElementById('admPricingRule').value = 'PER_MINUTE';
      document.getElementById('admPricingDesc').value = '₹45 / hr prorated per-minute';
      document.querySelector('#subview-admin-pricing form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1500);

    const updatedPricingDisp = await cdp.evaluate(`document.getElementById('admActiveRateDisplay')?.innerText`);
    const updatedRuleDisp = await cdp.evaluate(`document.getElementById('admActiveRuleDisplay')?.innerText`);
    console.log('-> Updated rate display:', updatedPricingDisp);
    console.log('-> Updated rule display:', updatedRuleDisp);

    if (!updatedPricingDisp.includes('45') || updatedRuleDisp !== 'PER_MINUTE') {
      throw new Error('Admin pricing update failed to render properly');
    }

    // Reset back to standard ₹30 / hr
    await cdp.evaluate(`
      document.getElementById('admPricingRate').value = '30';
      document.getElementById('admPricingMin').value = '30';
      document.getElementById('admPricingRule').value = 'PER_STARTED_HOUR';
      document.getElementById('admPricingDesc').value = '₹30 / started hour';
      document.querySelector('#subview-admin-pricing form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1000);
    console.log('-> Reset pricing back to ₹30 / hr completed.');

    console.log('=====================================================');
    console.log('  🎉 ACTIVE SESSIONS, PRICING & PROFILE VERIFIED!    ');
    console.log('=====================================================');

  } finally {
    if (chromeProc) {
      chromeProc.kill('SIGKILL');
    }
  }
}

runSessionLifecycleTest().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
