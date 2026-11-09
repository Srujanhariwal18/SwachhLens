import { spawn } from 'child_process';
import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:/Users/hp/.gemini/antigravity/brain/1b2de3fb-c431-499c-a9e3-ceb73d3363bd';
const OUT_DIR = path.join(ARTIFACT_DIR, 'audit_screenshots');

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

let backendProc = null;
let frontendProc = null;
let browser = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHttp(url, maxRetries = 35) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return true;
    } catch (e) {
      // retry
    }
    await sleep(1000);
  }
  throw new Error(`Timeout waiting for ${url}`);
}

async function cleanup() {
  if (browser) {
    try { await browser.close(); } catch (e) {}
  }
  if (frontendProc) {
    try { frontendProc.kill('SIGTERM'); } catch (e) {}
  }
  if (backendProc) {
    try { backendProc.kill('SIGTERM'); } catch (e) {}
  }
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);

async function main() {
  console.log('--- CAPTURING CURRENT LANDING PAGE AUDIT SCREENSHOTS ---');

  // 1. Start backend server
  console.log('1. Starting backend on port 5000...');
  backendProc = spawn('node', ['src/server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: '5000', NODE_ENV: 'development' },
    stdio: 'inherit',
    shell: true,
  });

  await waitForHttp('http://127.0.0.1:5000/api/v1/wards');
  console.log('Backend healthy.');

  // 2. Start frontend dev server
  console.log('2. Starting Vite on port 5173...');
  frontendProc = spawn('npx.cmd', ['vite', '--port', '5173', '--host'], {
    cwd: path.join(process.cwd(), 'frontend'),
    env: process.env,
    stdio: 'inherit',
    shell: true,
  });

  await waitForHttp('http://127.0.0.1:5173');
  console.log('Frontend healthy.');

  // 3. Launch Puppeteer Chrome
  browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  // Desktop 1440px
  console.log('3. Capturing 1440px desktop screenshot...');
  const pageDesk = await browser.newPage();
  await pageDesk.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  await pageDesk.goto('http://localhost:5173/', { waitUntil: 'networkidle0' });
  await sleep(1500); // Allow map/tiles to render
  const deskPath = path.join(OUT_DIR, 'current_landing_1440px.png');
  await pageDesk.screenshot({ path: deskPath, fullPage: true });
  console.log(`Saved desktop screenshot to ${deskPath}`);
  await pageDesk.close();

  // Mobile 375px
  console.log('4. Capturing 375px mobile screenshot...');
  const pageMob = await browser.newPage();
  await pageMob.setViewport({ width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await pageMob.goto('http://localhost:5173/', { waitUntil: 'networkidle0' });
  await sleep(1500);
  const mobPath = path.join(OUT_DIR, 'current_landing_375px.png');
  await pageMob.screenshot({ path: mobPath, fullPage: true });
  console.log(`Saved mobile screenshot to ${mobPath}`);
  await pageMob.close();

  console.log('--- CAPTURE COMPLETE ---');
  await cleanup();
  process.exit(0);
}

main().catch(async (err) => {
  console.error('Error during capture:', err);
  await cleanup();
  process.exit(1);
});

