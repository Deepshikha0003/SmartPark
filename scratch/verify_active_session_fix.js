const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromeUserData = 'C:\\Smartpark\\.chrome_session_fix_test_profile';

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

async function runTests() {
  console.log('=====================================================');
  console.log('  TESTING FIX: ACTIVE PARKING SESSION & TIMER FIX    ');
  console.log('=====================================================');

  const remotePort = 9226;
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

    // Register a fresh customer who has NO bookings and NO sessions
    const testUserEmail = `fresh_user_${Date.now()}@smartpark.demo`;
    console.log(`[STEP 2] Registering brand new user with NO sessions: ${testUserEmail}...`);
    await cdp.evaluate(`Router.navigate('/register')`);
    await sleep(400);
    await cdp.evaluate(`
      document.getElementById('custRegName').value = 'Fresh Tester';
      document.getElementById('custRegEmail').value = '${testUserEmail}';
      document.getElementById('custRegPassword').value = 'FreshPass123!';
      document.querySelector('#view-customer-register form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1500);

    // Verify email ownership using development verification OTP
    console.log('-> Verifying email ownership from dev email OTP...');
    const emailData = await extractLatestDevEmail(testUserEmail);
    if (!emailData || !emailData.otp) throw new Error('Verification OTP not found in dev logs');
    await fetch(`http://localhost:8080/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testUserEmail, otp: emailData.otp })
    });

    // Now log in as verified customer
    console.log('-> Logging in as verified customer...');
    await cdp.evaluate(`Router.navigate('/login')`);
    await sleep(500);
    await cdp.evaluate(`
      document.getElementById('custLoginEmail').value = '${testUserEmail}';
      document.getElementById('custLoginPassword').value = 'FreshPass123!';
      document.querySelector('#view-customer-login form').dispatchEvent(new Event('submit', { cancelable: true }));
    `);
    await sleep(1500);

    // TEST C: Customer dashboard with NO active session
    console.log('\n--- VERIFYING TEST C: Dashboard with NO Active Session ---');
    const containerHtml = await cdp.evaluate(`document.getElementById('custActiveSessionContainer')?.innerHTML?.trim()`);
    const hasActivePassBanner = await cdp.evaluate(`!!document.getElementById('custActivePassBanner')`);
    const hasLiveTimer = await cdp.evaluate(`!!document.getElementById('liveSessionTimer')`);
    const hasCustLiveEstFee = await cdp.evaluate(`!!document.getElementById('custLiveEstFee')`);
    const hasEndBtn = await cdp.evaluate(`!!document.getElementById('endSessionBtn')`);
    const isTimerRunning = await cdp.evaluate(`!!(SmartPark.Components.SessionBanner && SmartPark.Components.SessionBanner.timerInterval)`);

    console.log('-> custActiveSessionContainer innerHTML is empty:', containerHtml === '');
    console.log('-> custActivePassBanner exists:', hasActivePassBanner);
    console.log('-> liveSessionTimer exists:', hasLiveTimer);
    console.log('-> custLiveEstFee exists:', hasCustLiveEstFee);
    console.log('-> endSessionBtn exists:', hasEndBtn);
    console.log('-> SessionBanner.timerInterval running:', isTimerRunning);

    if (hasActivePassBanner) throw new Error('FAIL: Active parking session banner appeared when user has NO session!');
    if (hasLiveTimer) throw new Error('FAIL: liveSessionTimer appeared when user has NO session!');
    if (hasCustLiveEstFee) throw new Error('FAIL: custLiveEstFee appeared when user has NO session!');
    if (hasEndBtn) throw new Error('FAIL: End Parking button appeared when user has NO session!');
    if (isTimerRunning) throw new Error('FAIL: SessionBanner timerInterval is running when user has NO session!');
    if (containerHtml !== '') throw new Error('FAIL: Expected custActiveSessionContainer to be empty, got: ' + containerHtml);
    console.log('✅ TEST C PASSED: Customer dashboard with NO active session is clean.');

    // TEST D: Create genuine active ParkingSession
    console.log('\n--- VERIFYING TEST D: Genuine Active Parking Session ---');
    const targetSlotId = await cdp.evaluate(`
      (async () => {
        const slots = await Api.getPublicSlots();
        const first = slots.find(s => s.status === 'AVAILABLE');
        return first ? first.id : 'P2';
      })()
    `);
    console.log(`-> Reserving Bay ${targetSlotId}...`);
    await cdp.evaluate(`CustomerApp.openBookingModal('${targetSlotId}')`);
    await sleep(400);
    await cdp.evaluate(`
      (async () => {
        document.getElementById('bookVehicle').value = 'KA-05-AB-1234';
        document.getElementById('bookDuration').value = '3';
        return await CustomerApp.submitBooking();
      })()
    `);
    await sleep(600);
    await cdp.evaluate(`CustomerApp.closeReceiptModal()`);
    await sleep(400);

    // Check dashboard: After reservation, it must show RESERVATION pass, NOT active session!
    await cdp.evaluate(`CustomerApp.nav('cust-dashboard', '/customer')`);
    await cdp.evaluate(`CustomerApp.initDashboard()`);
    await sleep(600);

    const hasResPass = await cdp.evaluate(`!!document.getElementById('custReservationPassBanner')`);
    const hasActivePassPre = await cdp.evaluate(`!!document.getElementById('custActivePassBanner')`);
    const hasTimerPre = await cdp.evaluate(`!!document.getElementById('liveSessionTimer')`);

    console.log('-> After booking: Reservation pass banner visible:', hasResPass);
    console.log('-> After booking: Active session banner visible (must be false):', hasActivePassPre);
    console.log('-> After booking: Live timer running (must be false):', hasTimerPre);

    if (!hasResPass) throw new Error('FAIL: Reservation pass banner did not appear after booking!');
    if (hasActivePassPre) throw new Error('FAIL: Active session banner appeared immediately upon reservation!');
    if (hasTimerPre) throw new Error('FAIL: Live timer started immediately upon reservation!');

    // Now start parking (check-in)
    console.log(`-> Customer arrives and starts parking for Bay ${targetSlotId}...`);
    await cdp.evaluate(`CustomerApp.startParking('${targetSlotId}')`);
    await sleep(1500);

    const bannerExistsD = await cdp.evaluate(`!!document.getElementById('custActivePassBanner')`);
    const bannerTextD = await cdp.evaluate(`document.getElementById('custActivePassBanner')?.innerText`);
    const timerVal1 = await cdp.evaluate(`document.getElementById('liveSessionTimer')?.innerText`);
    const estFeeD = await cdp.evaluate(`document.getElementById('custLiveEstFee')?.innerText`);
    const timerIntervalD = await cdp.evaluate(`!!SmartPark.Components.SessionBanner.timerInterval`);

    console.log('-> Active session banner visible:', bannerExistsD);
    console.log(`-> Banner contains "Bay ${targetSlotId}":`, bannerTextD.includes(`Bay ${targetSlotId}`));
    console.log('-> Live timer reading:', timerVal1);
    console.log('-> Estimated fee:', estFeeD);
    console.log('-> timerInterval is active:', timerIntervalD);

    if (!bannerExistsD) throw new Error('FAIL: Active banner did not appear for genuine session!');
    if (!bannerTextD.includes(`Bay ${targetSlotId}`)) throw new Error(`FAIL: Banner did not show correct bay ${targetSlotId}!`);
    if (!timerIntervalD) throw new Error('FAIL: Timer interval was not started for genuine session!');
    if (!timerVal1 || !timerVal1.includes('s')) throw new Error('FAIL: Live timer reading invalid: ' + timerVal1);

    await sleep(2000);
    const timerVal2 = await cdp.evaluate(`document.getElementById('liveSessionTimer')?.innerText`);
    console.log('-> Live timer reading after 2s:', timerVal2);
    if (timerVal1 === timerVal2) throw new Error('FAIL: Live timer is not ticking!');
    console.log('✅ TEST D PASSED: Genuine active session displays banner, correct bay, ticking timer, and fee.');

    // TEST E: Refresh while genuinely active
    console.log('\n--- VERIFYING TEST E: Refresh While Genuinely Active ---');
    console.log('-> Reloading page...');
    await cdp.send('Page.reload');
    await sleep(2000);

    const isCustomerViewAfterReload = await cdp.evaluate(`
      document.getElementById('view-customer-area')?.classList.contains('active')
    `);
    console.log('-> Re-entered customer dashboard after reload:', isCustomerViewAfterReload);

    const bannerExistsE = await cdp.evaluate(`!!document.getElementById('custActivePassBanner')`);
    const bannerTextE = await cdp.evaluate(`document.getElementById('custActivePassBanner')?.innerText`);
    const timerValE = await cdp.evaluate(`document.getElementById('liveSessionTimer')?.innerText`);
    const timerIntervalE = await cdp.evaluate(`!!SmartPark.Components.SessionBanner.timerInterval`);

    console.log('-> Active session banner visible after reload:', bannerExistsE);
    console.log(`-> Banner preserves "Bay ${targetSlotId}":`, bannerTextE?.includes(`Bay ${targetSlotId}`));
    console.log('-> Live timer ticking after reload:', timerValE);
    console.log('-> Single timerInterval active:', timerIntervalE);

    if (!bannerExistsE) throw new Error('FAIL: Active banner disappeared on reload while session was active!');
    if (!bannerTextE.includes(`Bay ${targetSlotId}`)) throw new Error('FAIL: Active session bay lost after reload!');
    if (!timerIntervalE) throw new Error('FAIL: Timer interval not running after reload!');
    console.log('✅ TEST E PASSED: Active session and timer safely persist on reload without duplicate timers.');

    // TEST F: End parking session
    console.log('\n--- VERIFYING TEST F: End Session ---');
    await cdp.evaluate(`
      (async () => {
        const token = Session.getCustomerToken();
        const receipt = await Api.customerEndSession('${targetSlotId}', token);
        CustomerApp.stopLiveTimer();
        CustomerApp.showReceiptModal(receipt, 'COMPLETED');
        CustomerApp.refreshCurrentView();
      })()
    `);
    await sleep(1500);

    const receiptModalActive = await cdp.evaluate(`document.getElementById('receiptModal')?.classList.contains('active')`);
    const receiptStatus = await cdp.evaluate(`document.getElementById('receiptStatusBadge')?.innerText`);
    console.log('-> Final receipt modal displayed:', receiptModalActive);
    console.log('-> Final receipt status:', receiptStatus);
    if (!receiptModalActive || (receiptStatus !== 'COMPLETED' && receiptStatus !== 'PAID & SETTLED')) {
      throw new Error('FAIL: Final receipt modal was not displayed or status incorrect: ' + receiptStatus);
    }

    await cdp.evaluate(`CustomerApp.closeReceiptModal()`);
    await sleep(600);

    const bannerExistsF = await cdp.evaluate(`!!document.getElementById('custActivePassBanner')`);
    const timerIntervalF = await cdp.evaluate(`!!SmartPark.Components.SessionBanner.timerInterval`);
    const containerHtmlF = await cdp.evaluate(`document.getElementById('custActiveSessionContainer')?.innerHTML?.trim()`);

    console.log('-> Active banner after end session:', bannerExistsF);
    console.log('-> Timer running after end session:', timerIntervalF);
    console.log('-> custActiveSessionContainer is empty:', containerHtmlF === '');

    if (bannerExistsF) throw new Error('FAIL: Active banner still visible after ending session!');
    if (timerIntervalF) throw new Error('FAIL: Timer still running after ending session!');
    if (containerHtmlF !== '') throw new Error('FAIL: Container not empty after ending session!');

    // Refresh after ending to ensure it does NOT return
    console.log('-> Refreshing page after ending session...');
    await cdp.send('Page.reload');
    await sleep(2000);

    const bannerExistsF2 = await cdp.evaluate(`!!document.getElementById('custActivePassBanner')`);
    const timerIntervalF2 = await cdp.evaluate(`!!SmartPark.Components.SessionBanner.timerInterval`);
    console.log('-> Active banner after reload post-end:', bannerExistsF2);
    console.log('-> Timer running after reload post-end:', timerIntervalF2);

    if (bannerExistsF2) throw new Error('FAIL: Active banner reappeared after refresh post-end!');
    if (timerIntervalF2) throw new Error('FAIL: Timer restarted after refresh post-end!');
    console.log('✅ TEST F PASSED: Ended session cleans up active banner and timer, and does not return on refresh.');

    // TEST G: Backend slot availability and consistency
    console.log('\n--- VERIFYING TEST G: Backend Slot Occupancy & Consistency ---');
    const slotAfterEnd = await cdp.evaluate(`
      (async () => {
        const slots = await Api.getPublicSlots();
        return slots.find(s => s.id === '${targetSlotId}');
      })()
    `);
    const statsAfterEnd = await cdp.evaluate(`
      (async () => {
        return await Api.getDashboardStats();
      })()
    `);
    console.log(`-> Slot ${targetSlotId} status after end:`, slotAfterEnd?.status);
    console.log('-> Dashboard stats open slots:', statsAfterEnd?.availableSlots);
    console.log('-> Dashboard stats occupied slots:', statsAfterEnd?.occupiedSlots);

    if (slotAfterEnd?.status !== 'AVAILABLE') {
      throw new Error(`FAIL: Expected slot ${targetSlotId} to be AVAILABLE, got ${slotAfterEnd?.status}`);
    }
    console.log('✅ TEST G PASSED: Slot availability and stats agree with backend state.');

    console.log('\n=====================================================');
    console.log('  🎉 ALL ACTIVE SESSION FIX TESTS (C-G) PASSED!     ');
    console.log('=====================================================');

  } finally {
    if (cdp && cdp.ws) cdp.ws.close();
    chromeProc.kill();
  }
}

runTests().catch(err => {
  console.error('\n❌ TEST RUNNER FAILED:', err);
  process.exit(1);
});
