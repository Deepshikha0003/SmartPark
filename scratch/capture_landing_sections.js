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

async function main() {
  const chromeProc = spawn(chromePath, [
    '--remote-debugging-port=9222',
    '--headless=new',
    `--user-data-dir=${chromeUserData}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check'
  ]);

  await sleep(1500);

  try {
    const targetsRes = await fetch('http://127.0.0.1:9222/json');
    const targets = await targetsRes.json();
    const pageTarget = targets.find(t => t.type === 'page');
    const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('DOM.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false
    });

    await cdp.send('Page.navigate', { url: 'http://localhost:8080/' });
    await sleep(1500);

    // 1. Scroll to Deck Visual Section
    await cdp.evaluate(`document.getElementById('deck').scrollIntoView({ behavior: 'instant', block: 'start' });`);
    await sleep(600);
    await captureScreen(cdp, 'screenshot_landing_deck_aisle.png');

    // 2. Scroll to How it Works & Why SmartPark
    await cdp.evaluate(`document.getElementById('how').scrollIntoView({ behavior: 'instant', block: 'start' });`);
    await sleep(600);
    await captureScreen(cdp, 'screenshot_landing_how_why.png');

    // 3. Scroll to Footer
    await cdp.evaluate(`window.scrollTo(0, document.body.scrollHeight);`);
    await sleep(600);
    await captureScreen(cdp, 'screenshot_landing_footer.png');

    cdp.close();
  } catch(e) {
    console.error('Error:', e);
  } finally {
    chromeProc.kill();
  }
}

main();
