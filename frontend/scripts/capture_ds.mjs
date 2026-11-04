import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const outDir = 'D:\\Projects\\New folder\\frontend-v2\\screenshots';
const artifactDir = 'C:\\Users\\hp\\.gemini\\antigravity\\brain\\c40223e2-9c7f-41e8-833c-f25f12c8c4cb';
const userDataDir = 'D:\\Projects\\New folder\\frontend-v2\\.edge-temp-profile';

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 1. Start Edge with CDP remote debugging
const edgeProcess = spawn(edgePath, [
  '--headless=new',
  '--disable-gpu',
  '--remote-debugging-port=9222',
  `--user-data-dir=${userDataDir}`,
  '--window-size=1440,900',
  'about:blank',
]);

// Wait for CDP endpoint to become ready
async function waitForCDP(retries = 25) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch('http://127.0.0.1:9222/json/version');
      if (res.ok) {
        const json = await res.json();
        return json.webSocketDebuggerUrl;
      }
    } catch {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  throw new Error('Failed to connect to Edge CDP endpoint on port 9222');
}

async function main() {
  const wsUrl = await waitForCDP();
  console.log('Connected to Edge CDP at:', wsUrl);

  const ws = new WebSocket(wsUrl);

  let idCounter = 1;
  const pendingRequests = new Map();

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pendingRequests.has(msg.id)) {
      const { resolve, reject } = pendingRequests.get(msg.id);
      pendingRequests.delete(msg.id);
      if (msg.error) {
        reject(new Error(msg.error.message));
      } else {
        resolve(msg.result);
      }
    }
  };

  await new Promise((r) => (ws.onopen = r));

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = idCounter++;
      pendingRequests.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  // Create and attach to a new page target
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });

  function sendPage(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = idCounter++;
      pendingRequests.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, sessionId, method, params }));
    });
  }

  await sendPage('Page.enable');
  await sendPage('Runtime.enable');

  async function capture(filename, width, height, setupFn = null, waitMs = 2000) {
    await sendPage('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });

    if (setupFn) {
      await setupFn();
    }
    await new Promise((r) => setTimeout(r, waitMs));

    const { data } = await sendPage('Page.captureScreenshot', { format: 'png' });
    const localPath = path.join(outDir, filename);
    const artPath = path.join(artifactDir, filename);
    const buf = Buffer.from(data, 'base64');
    fs.writeFileSync(localPath, buf);
    fs.writeFileSync(artPath, buf);
    console.log(`Saved screenshot: ${filename} (${Math.round(buf.length / 1024)} KB)`);
  }

  try {
    console.log('Navigating to http://localhost:4173/design-system...');
    await sendPage('Page.navigate', { url: 'http://localhost:4173/design-system' });
    await new Promise((r) => setTimeout(r, 2500));

    // 1. Light Mode Desktop (Top: Swatches & Typography)
    await capture('ds_01_light_desktop_palette.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `
          document.documentElement.classList.remove('dark');
          localStorage.setItem('pwm_theme', 'light');
          window.scrollTo(0, 0);
        `,
      });
    }, 1500);

    // 2. Light Mode Desktop (Badges, Buttons & Form Primitives)
    await capture('ds_02_light_desktop_components.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `window.scrollTo(0, 750);`,
      });
    }, 1000);

    // 3. Light Mode Desktop (Summary Strip, Evidence Photos & Records Table)
    await capture('ds_03_light_desktop_table_evidence.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `window.scrollTo(0, 1550);`,
      });
    }, 1000);

    // 4. Dark Mode Desktop (Top: Swatches & Typography)
    await capture('ds_04_dark_desktop_palette.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `
          document.documentElement.classList.add('dark');
          localStorage.setItem('pwm_theme', 'dark');
          window.scrollTo(0, 0);
        `,
      });
    }, 1500);

    // 5. Dark Mode Desktop (Badges, Buttons & Form Primitives)
    await capture('ds_05_dark_desktop_components.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `window.scrollTo(0, 750);`,
      });
    }, 1000);

    // 6. Dark Mode Desktop (Summary Strip, Evidence Photos & Records Table)
    await capture('ds_06_dark_desktop_table_evidence.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `window.scrollTo(0, 1550);`,
      });
    }, 1000);

    // 7. Mobile Viewport 375px (Light Mode)
    await capture('ds_07_mobile_375_light.png', 375, 812, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `
          document.documentElement.classList.remove('dark');
          localStorage.setItem('pwm_theme', 'light');
          window.scrollTo(0, 0);
        `,
      });
    }, 1500);

    // 8. Mobile Viewport 375px (Dark Mode)
    await capture('ds_08_mobile_375_dark.png', 375, 812, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `
          document.documentElement.classList.add('dark');
          localStorage.setItem('pwm_theme', 'dark');
          window.scrollTo(0, 0);
        `,
      });
    }, 1500);

    console.log('ALL 8 DESIGN SYSTEM SPECIMENS CAPTURED SUCCESSFULLY!');
  } finally {
    ws.close();
    edgeProcess.kill();
  }
}

main().catch((err) => {
  console.error('Error during capture:', err);
  edgeProcess.kill();
  process.exit(1);
});

