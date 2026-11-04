import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const outDir = 'D:\\Projects\\New folder\\frontend-v2\\screenshots';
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
  '--window-size=1280,850',
  'about:blank',
]);

// Wait for CDP endpoint to become ready
async function waitForCDP(retries = 20) {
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
  await sendPage('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 850,
    deviceScaleFactor: 1,
    mobile: false,
  });

  async function capture(filename, url, setupFn = null, waitMs = 2500) {
    if (setupFn) {
      await setupFn();
    }
    console.log(`Navigating to ${url}...`);
    await sendPage('Page.navigate', { url });
    await new Promise((r) => setTimeout(r, waitMs));

    const { data } = await sendPage('Page.captureScreenshot', { format: 'png' });
    const filePath = path.join(outDir, filename);
    fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
    console.log(`Saved screenshot: ${filename} (${Math.round(data.length * 0.75 / 1024)} KB)`);
  }

  async function setToken(token) {
    await sendPage('Runtime.evaluate', {
      expression: `localStorage.setItem('pwm_v2_auth_token', '${token}');`,
    });
  }

  async function clearToken() {
    await sendPage('Runtime.evaluate', {
      expression: `localStorage.removeItem('pwm_v2_auth_token');`,
    });
  }

  try {
    // 1. Landing Page (Logged Out)
    await capture('01_landing_logged_out.png', 'http://localhost:4173/', clearToken, 3000);

    // 2. Sign In Page
    await capture('02_sign_in_page.png', 'http://localhost:4173/sign-in', clearToken, 2000);

    // 3. Sign Up Page (Citizens Only)
    await capture('03_sign_up_page.png', 'http://localhost:4173/sign-up', clearToken, 2000);

    // 4. Citizen Dashboard (Priya Sharma)
    await capture(
      '04_citizen_dashboard.png',
      'http://localhost:4173/citizen',
      () => setToken('fake-jwt-token-for-13a798f0-a7c0-4298-9774-c1b2fd1ec89a-1'),
      3000
    );

    // 5. Driver Dashboard (Ravi Kumar)
    await capture(
      '05_driver_dashboard.png',
      'http://localhost:4173/driver',
      () => setToken('fake-jwt-token-for-0ebceab7-63da-40d1-a3ee-d72e3b7c07d3-1'),
      3000
    );

    // 6. Supervisor Overview (Ananya Rao)
    await capture(
      '06_supervisor_dashboard.png',
      'http://localhost:4173/supervisor',
      () => setToken('fake-jwt-token-for-8d39b3ee-39f7-4de9-8ae6-b5728c914532-1'),
      3000
    );

    // 7. Admin Overview (Suresh Nair)
    await capture(
      '07_admin_dashboard.png',
      'http://localhost:4173/admin',
      () => setToken('fake-jwt-token-for-26a9dfdc-bc63-4ade-af4f-763efdfaf8d9-1'),
      3000
    );

    // 8. Inactive Account Screen
    await capture(
      '08_inactive_account.png',
      'http://localhost:4173/inactive-account',
      clearToken,
      2000
    );

    console.log('ALL SCREENSHOTS CAPTURED SUCCESSFULLY!');
  } finally {
    ws.close();
    edgeProcess.kill();
  }
}

main().catch((err) => {
  console.error('Error during screenshot capture:', err);
  edgeProcess.kill();
  process.exit(1);
});

