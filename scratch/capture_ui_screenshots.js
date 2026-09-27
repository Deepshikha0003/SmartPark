const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromeUserData = 'C:\\Smartpark\\.chrome_screenshot_profile';
const artifactDir = 'C:\\Users\\Dell\\.gemini\\antigravity\\brain\\55c20080-a350-4170-87ed-4294334377d8';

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

async function captureScreen(cdp, filename) {
  const result = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const buf = Buffer.from(result.data, 'base64');
  const targetPath = path.join(artifactDir, filename);
  fs.writeFileSync(targetPath, buf);
  console.log(`Saved screenshot: ${filename} (${buf.length} bytes)`);
}

async function setViewport(cdp, width, height, mobile = false) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile
  });
  await sleep(600);
}

async function main() {
  console.log('Capturing High-Fidelity UI Modernization Screenshots...');
  if (fs.existsSync(chromeUserData)) {
    try { fs.rmSync(chromeUserData, { recursive: true, force: true }); } catch (e) {}
  }

  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9224',
    `--user-data-dir=${chromeUserData}`,
    '--window-size=1440,900',
    'http://localhost:8080/'
  ]);

  await sleep(3000);

  let cdp;
  try {
    const listRes = await fetch('http://127.0.0.1:9224/json');
    const tabs = await listRes.json();
    const pageTab = tabs.find(t => t.type === 'page');
    cdp = new CdpClient(pageTab.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // 1. Desktop 1440x900 - Landing Page
    console.log('1. Desktop Landing Page');
    await setViewport(cdp, 1440, 900, false);
    await cdp.send('Page.navigate', { url: 'http://localhost:8080/' });
    await sleep(1500);
    await captureScreen(cdp, 'screenshot_desktop_landing.png');

    // 2. Customer Flow: Register & Reserve Bay P2
    console.log('2. Customer Dashboard & Active Session');
    const custEmail = `rahul_${Date.now()}@smartpark.demo`;
    await cdp.evaluate(`
      (async () => {
        const auth = await Api.register({
          name: 'Rahul Sharma',
          email: '${custEmail}',
          password: 'Password123!',
          vehicleNumber: 'KA-01-MJ-5500'
        });
        Session.setCustomerToken(auth.token);
        Session.setCustomerUser(auth.user);
        await Api.bookSlot('P2', { durationHours: 2, vehicleNumber: 'KA-01-MJ-5500' }, auth.token);
        Router.navigate('/customer');
        await CustomerApp.initDashboard();
      })()
    `);
    await sleep(2500);
    await captureScreen(cdp, 'screenshot_desktop_customer_active_timer.png');

    // Directions Modal
    console.log('2b. Directions Modal');
    await cdp.evaluate(`CustomerApp.showDirectionsModal()`);
    await sleep(800);
    await captureScreen(cdp, 'screenshot_desktop_directions_modal.png');
    await cdp.evaluate(`CustomerApp.closeDirectionsModal()`);
    await sleep(400);

    // Customer Discovery & Slots View
    console.log('3. Customer Discovery & Slots View');
    await cdp.evaluate(`
      (async () => {
        Router.navigate('/customer/slots');
        await CustomerApp.renderSlotsView();
      })()
    `);
    await sleep(1500);
    await captureScreen(cdp, 'screenshot_desktop_customer_slots.png');
    await captureScreen(cdp, 'screenshot_desktop_discovery_deck.png');

    // Receipt Modal (Checkout Session)
    console.log('3b. Receipt Modal');
    await cdp.evaluate(`
      (async () => {
        const token = Session.getCustomerToken();
        const receipt = await Api.customerEndSession('P2', token);
        CustomerApp.stopLiveTimer();
        CustomerApp.showReceiptModal(receipt, 'COMPLETED');
      })()
    `);
    await sleep(1000);
    await captureScreen(cdp, 'screenshot_desktop_receipt_modal.png');
    await cdp.evaluate(`CustomerApp.closeReceiptModal()`);
    await sleep(500);

    // Customer Profile View
    console.log('4. Customer Profile View');
    await cdp.evaluate(`
      (async () => {
        Router.navigate('/customer/profile');
        await CustomerApp.renderProfileView();
      })()
    `);
    await sleep(1500);
    await captureScreen(cdp, 'screenshot_desktop_customer_profile.png');

    // 5. Admin Console Desktop
    console.log('5. Admin Console Desktop');
    await cdp.evaluate(`
      (async () => {
        Session.clearCustomer();
        const auth = await Api.adminLogin({ username: 'admin', password: 'admin123' });
        Session.setAdminToken(auth.token);
        Router.navigate('/admin/dashboard');
        await AdminApp.init();
      })()
    `);
    await sleep(2000);
    await captureScreen(cdp, 'screenshot_desktop_admin_console.png');

    // 6. Laptop 1280x800 Admin Console
    console.log('6. Laptop 1280x800 Admin Console');
    await setViewport(cdp, 1280, 800, false);
    await sleep(1000);
    await captureScreen(cdp, 'screenshot_laptop_admin.png');

    // 7. Mobile 390x844 (iPhone 12/13/14) Customer View
    console.log('7. Mobile Customer Dashboard & Bottom Nav');
    await setViewport(cdp, 390, 844, true);
    await cdp.evaluate(`
      (async () => {
        Session.clearAdmin();
        const auth = await Api.login({ email: '${custEmail}', password: 'Password123!' });
        Session.setCustomerToken(auth.token);
        Session.setCustomerUser(auth.user);
        Router.navigate('/customer');
        await CustomerApp.initDashboard();
      })()
    `);
    await sleep(2000);
    await captureScreen(cdp, 'screenshot_mobile_customer_dashboard.png');

    // Mobile Slots
    console.log('8. Mobile Customer Slots');
    await cdp.evaluate(`
      (async () => {
        Router.navigate('/customer/slots');
        await CustomerApp.renderSlotsView();
      })()
    `);
    await sleep(1500);
    await captureScreen(cdp, 'screenshot_mobile_customer_slots.png');

    // Mobile Landing
    console.log('9. Mobile Landing Page');
    await cdp.evaluate(`
      Session.clearCustomer();
      Router.navigate('/');
    `);
    await sleep(1500);
    await captureScreen(cdp, 'screenshot_mobile_landing.png');

    console.log('ALL HIGH-FIDELITY SCREENSHOTS CAPTURED SUCCESSFULLY!');
  } finally {
    if (cdp) cdp.close();
    chromeProc.kill();
    try { fs.rmSync(chromeUserData, { recursive: true, force: true }); } catch (e) {}
  }
}

main().catch(err => {
  console.error('Screenshot capture failed:', err);
  process.exit(1);
});
