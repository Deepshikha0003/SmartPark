const { spawn } = require('child_process');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromeUserData = 'C:\\Smartpark\\.chrome_responsive_profile';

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

const VIEWPORTS = [
  { width: 320, height: 568, name: '320px (iPhone SE / Small Mobile)' },
  { width: 375, height: 667, name: '375px (iPhone 8 / Compact Mobile)' },
  { width: 390, height: 844, name: '390px (iPhone 12/13/14 / Modern Phone)' },
  { width: 414, height: 896, name: '414px (iPhone Plus / Large Phone)' },
  { width: 480, height: 854, name: '480px (Android Phablet / Wide Mobile)' },
  { width: 768, height: 1024, name: '768px (iPad Mini / Small Tablet)' },
  { width: 820, height: 1180, name: '820px (iPad Air / Medium Tablet)' },
  { width: 1024, height: 768, name: '1024px (iPad Pro / Small Laptop)' },
  { width: 1280, height: 800, name: '1280px (Standard Laptop)' },
  { width: 1366, height: 768, name: '1366px (HD Laptop)' },
  { width: 1440, height: 900, name: '1440px (MacBook Pro / Desktop)' },
  { width: 1920, height: 1080, name: '1920px (Full HD Monitor)' }
];

async function runResponsiveAudit() {
  console.log('=====================================================');
  console.log('       SMARTPARK MULTI-VIEWPORT RESPONSIVE AUDIT     ');
  console.log('=====================================================');

  if (fs.existsSync(chromeUserData)) {
    try { fs.rmSync(chromeUserData, { recursive: true, force: true }); } catch (e) {}
  }

  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9223',
    `--user-data-dir=${chromeUserData}`,
    '--window-size=1280,800',
    'http://localhost:8080/'
  ]);

  await sleep(2500);

  let cdp;
  try {
    const listRes = await fetch('http://127.0.0.1:9223/json');
    const tabs = await listRes.json();
    const pageTab = tabs.find(t => t.type === 'page');
    cdp = new CdpClient(pageTab.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // Test each viewport on Public Landing
    console.log('\n--- 1. AUDITING PUBLIC LANDING PAGE (/) ---');
    await cdp.send('Page.navigate', { url: 'http://localhost:8080/' });
    await sleep(1500);

    const results = [];

    for (const vp of VIEWPORTS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width <= 820
      });
      await sleep(400);

      const check = await cdp.evaluate(`
        (() => {
          const scrollW = document.documentElement.scrollWidth;
          const innerW = window.innerWidth;
          const overflow = scrollW > innerW;
          
          let offending = [];
          if (overflow) {
            document.querySelectorAll('*').forEach(el => {
              const r = el.getBoundingClientRect();
              if (r.right > innerW + 1) {
                offending.push({
                  tag: el.tagName.toLowerCase(),
                  id: el.id,
                  cls: (el.className || '').toString().slice(0, 40),
                  right: Math.round(r.right),
                  width: Math.round(r.width)
                });
              }
            });
          }
          return { scrollW, innerW, overflow, offendingCount: offending.length, offending: offending.slice(0, 5) };
        })()
      `);

      const statusStr = check.overflow ? `FAIL (Overflow: scrollW=${check.scrollW} > innerW=${check.innerW})` : 'PASS (No overflow)';
      console.log(`[Viewport ${vp.width}x${vp.height}] ${vp.name}: ${statusStr}`);
      if (check.overflow) {
        console.log('   Offending elements:', JSON.stringify(check.offending));
      }
      results.push({ viewport: vp.width, page: 'Landing', ...check });
    }

    // Now test Customer Dashboard responsive behavior
    console.log('\n--- 2. AUDITING CUSTOMER PORTAL ---');
    // Login as pre-seeded demo user
    await cdp.evaluate(`
      (async () => {
        Router.navigate('/login');
        document.getElementById('custLoginEmail').value = 'john.doe@smartpark.demo';
        document.getElementById('custLoginPassword').value = 'pass1234';
        await Auth.loginCustomer();
      })()
    `);
    await sleep(1500);

    for (const vp of VIEWPORTS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width <= 820
      });
      await sleep(400);

      const check = await cdp.evaluate(`
        (() => {
          const scrollW = document.documentElement.scrollWidth;
          const innerW = window.innerWidth;
          const overflow = scrollW > innerW;
          
          let offending = [];
          if (overflow) {
            document.querySelectorAll('*').forEach(el => {
              const r = el.getBoundingClientRect();
              if (r.right > innerW + 1) {
                offending.push({
                  tag: el.tagName.toLowerCase(),
                  id: el.id,
                  cls: (el.className || '').toString().slice(0, 40),
                  right: Math.round(r.right),
                  width: Math.round(r.width)
                });
              }
            });
          }
          return { scrollW, innerW, overflow, offendingCount: offending.length, offending: offending.slice(0, 5) };
        })()
      `);

      const statusStr = check.overflow ? `FAIL (Overflow: scrollW=${check.scrollW} > innerW=${check.innerW})` : 'PASS (No overflow)';
      console.log(`[Viewport ${vp.width}x${vp.height}] Customer Dashboard: ${statusStr}`);
      if (check.overflow) {
        console.log('   Offending elements:', JSON.stringify(check.offending));
      }
      results.push({ viewport: vp.width, page: 'Customer', ...check });
    }

    // Now test Admin Portal responsive behavior
    console.log('\n--- 3. AUDITING ADMIN PORTAL ---');
    await cdp.evaluate(`
      (async () => {
        Auth.logoutCustomer();
        Router.navigate('/admin/login');
        document.getElementById('adminLoginUser').value = 'admin';
        document.getElementById('adminLoginPass').value = 'admin123';
        await Auth.loginAdmin();
      })()
    `);
    await sleep(1500);

    for (const vp of VIEWPORTS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width <= 820
      });
      await sleep(400);

      const check = await cdp.evaluate(`
        (() => {
          const scrollW = document.documentElement.scrollWidth;
          const innerW = window.innerWidth;
          const overflow = scrollW > innerW;
          
          let offending = [];
          if (overflow) {
            document.querySelectorAll('*').forEach(el => {
              const r = el.getBoundingClientRect();
              if (r.right > innerW + 1) {
                offending.push({
                  tag: el.tagName.toLowerCase(),
                  id: el.id,
                  cls: (el.className || '').toString().slice(0, 40),
                  right: Math.round(r.right),
                  width: Math.round(r.width)
                });
              }
            });
          }
          return { scrollW, innerW, overflow, offendingCount: offending.length, offending: offending.slice(0, 5) };
        })()
      `);

      const statusStr = check.overflow ? `FAIL (Overflow: scrollW=${check.scrollW} > innerW=${check.innerW})` : 'PASS (No overflow)';
      console.log(`[Viewport ${vp.width}x${vp.height}] Admin Dashboard: ${statusStr}`);
      if (check.overflow) {
        console.log('   Offending elements:', JSON.stringify(check.offending));
      }
      results.push({ viewport: vp.width, page: 'Admin', ...check });
    }

    const failed = results.filter(r => r.overflow);
    console.log('\n=====================================================');
    console.log(`AUDIT FINISHED: ${results.length - failed.length} passed, ${failed.length} failed.`);
    console.log('=====================================================');

  } finally {
    if (cdp) cdp.close();
    chromeProc.kill('SIGKILL');
  }
}

runResponsiveAudit().catch(err => {
  console.error('Audit execution error:', err);
  process.exit(1);
});
