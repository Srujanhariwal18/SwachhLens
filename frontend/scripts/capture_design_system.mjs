import { preview } from 'vite';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const outDir = 'D:\\Projects\\New folder\\frontend-v2\\screenshots';
const artifactDir = 'C:\\Users\\hp\\.gemini\\antigravity\\brain\\c40223e2-9c7f-41e8-833c-f25f12c8c4cb';
const userDataDir = 'D:\\Projects\\New folder\\frontend-v2\\.edge-temp-profile-ds';

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

function startEdge() {
  return new Promise((resolve, reject) => {
    console.log('Spawning Edge browser...');
    const edgeProcess = spawn(edgePath, [
      '--headless=new',
      '--disable-gpu',
      '--remote-debugging-port=9222',
      `--user-data-dir=${userDataDir}`,
      '--window-size=1440,900',
      'about:blank',
    ]);

    const timeout = setTimeout(() => {
      reject(new Error('Edge startup timed out waiting for ws URL'));
    }, 15000);

    edgeProcess.stderr.on('data', (data) => {
      const text = data.toString();
      const match = text.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:9222\/[^\s]+)/);
      if (match) {
        clearTimeout(timeout);
        const wsUrl = match[1].trim();
        console.log('Found Edge WS URL:', wsUrl);
        resolve({ edgeProcess, wsUrl });
      }
    });

    edgeProcess.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

async function main() {
  console.log('Starting Vite preview server...');
  const previewServer = await preview({
    root: 'D:\\Projects\\New folder\\frontend-v2',
    preview: {
      port: 4173,
      strictPort: true,
    },
  });
  console.log('Vite preview server running on port 4173');

  const { edgeProcess, wsUrl } = await startEdge();

  async function connectWS(url, retries = 15) {
    for (let i = 0; i < retries; i++) {
      try {
        console.log(`Connecting to WebSocket (attempt ${i + 1}/${retries})...`);
        const ws = new WebSocket(url);
        await new Promise((resolve, reject) => {
          ws.addEventListener('open', resolve, { once: true });
          ws.addEventListener('error', reject, { once: true });
        });
        console.log('WebSocket connection opened successfully!');
        return ws;
      } catch (err) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    throw new Error('Failed to connect to WebSocket after retries');
  }

  const ws = await connectWS(wsUrl);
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

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = idCounter++;
      const timer = setTimeout(() => {
        pendingRequests.delete(id);
        reject(new Error(`CDP command ${method} timed out`));
      }, 10000);
      pendingRequests.set(id, {
        resolve: (val) => { clearTimeout(timer); resolve(val); },
        reject: (err) => { clearTimeout(timer); reject(err); }
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  console.log('Creating browser target...');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  console.log('Attaching to target:', targetId);
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  console.log('Attached with sessionId:', sessionId);

  function sendPage(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = idCounter++;
      const timer = setTimeout(() => {
        pendingRequests.delete(id);
        reject(new Error(`Page command ${method} timed out`));
      }, 10000);
      pendingRequests.set(id, {
        resolve: (val) => { clearTimeout(timer); resolve(val); },
        reject: (err) => { clearTimeout(timer); reject(err); }
      });
      ws.send(JSON.stringify({ id, sessionId, method, params }));
    });
  }

  await sendPage('Page.enable');
  await sendPage('Runtime.enable');

  async function capture(filename, width, height, setupFn = null, waitMs = 2000) {
    console.log(`Setting viewport ${width}x${height}...`);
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

    console.log(`Capturing screenshot ${filename}...`);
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

    // 1. Light Mode Desktop (Colors & Typography)
    await capture('ds_01_light_desktop.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `
          document.documentElement.classList.remove('dark');
          localStorage.setItem('pwm_theme', 'light');
          window.scrollTo(0, 0);
        `,
      });
    }, 1500);

    // 2. Light Mode Desktop (Badges & Buttons)
    await capture('ds_02_light_desktop_controls.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `window.scrollTo(0, 680);`,
      });
    }, 1000);

    // 3. Light Mode Desktop (Forms, Summary Strip, Evidence & Table)
    await capture('ds_03_light_desktop_evidence.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `window.scrollTo(0, 1380);`,
      });
    }, 1000);

    // 4. Dark Mode Desktop (Colors & Typography)
    await capture('ds_04_dark_desktop.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `
          document.documentElement.classList.add('dark');
          localStorage.setItem('pwm_theme', 'dark');
          window.scrollTo(0, 0);
        `,
      });
    }, 1500);

    // 5. Dark Mode Desktop (Badges, Buttons & Forms)
    await capture('ds_05_dark_desktop_controls.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `window.scrollTo(0, 680);`,
      });
    }, 1000);

    // 6. Dark Mode Desktop (Summary Strip, Evidence & Table)
    await capture('ds_06_dark_desktop_evidence.png', 1440, 900, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `window.scrollTo(0, 1380);`,
      });
    }, 1000);

    // 7. Mobile 375px Light
    await capture('ds_07_mobile_light.png', 375, 812, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `
          document.documentElement.classList.remove('dark');
          localStorage.setItem('pwm_theme', 'light');
          window.scrollTo(0, 0);
        `,
      });
    }, 1500);

    // 8. Mobile 375px Dark
    await capture('ds_08_mobile_dark.png', 375, 812, async () => {
      await sendPage('Runtime.evaluate', {
        expression: `
          document.documentElement.classList.add('dark');
          localStorage.setItem('pwm_theme', 'dark');
          window.scrollTo(0, 0);
        `,
      });
    }, 1500);

    console.log('ALL DESIGN SYSTEM SCREENSHOTS CAPTURED SUCCESSFULLY!');
  } finally {
    ws.close();
    edgeProcess.kill();
    await previewServer.close();
  }
}

main().catch((err) => {
  console.error('Error during capture:', err);
  process.exit(1);
});
