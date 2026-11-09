import { spawn } from 'child_process';
import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:/Users/hp/.gemini/antigravity/brain/1b2de3fb-c431-499c-a9e3-ceb73d3363bd';
const OUT_DIR = path.join(ARTIFACT_DIR, 'new_landing_screenshots');

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

let backendProc = null;
let frontendProc = null;
let browser = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function isHttpUp(url) {
  try {
    const res = await fetch(url);
    return res.status < 500;
  } catch (e) {
    return false;
  }
}

async function waitForHttp(url, maxRetries = 35) {
  for (let i = 0; i < maxRetries; i++) {
    if (await isHttpUp(url)) return true;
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
  console.log('--- STARTING MULTI-VIEWPORT SCREENSHOTS & AUDIT ---');

  // Check / start backend
  const backendUp = await isHttpUp('http://127.0.0.1:5000/api/v1/wards');
  if (!backendUp) {
    console.log('Starting backend on port 5000...');
    backendProc = spawn('node', ['src/server.js'], {
      cwd: process.cwd(),
      env: { ...process.env, PORT: '5000', NODE_ENV: 'development' },
      stdio: 'inherit',
      shell: true,
    });
    await waitForHttp('http://127.0.0.1:5000/api/v1/wards');
    console.log('Backend started.');
  } else {
    console.log('Backend already running.');
  }

  // Check / start frontend preview
  const frontendUp = await isHttpUp('http://127.0.0.1:5173');
  if (!frontendUp) {
    console.log('Starting Vite production preview on port 5173...');
    frontendProc = spawn('npx.cmd', ['vite', 'preview', '--port', '5173', '--host'], {
      cwd: path.join(process.cwd(), 'frontend'),
      env: process.env,
      stdio: 'inherit',
      shell: true,
    });
    await waitForHttp('http://127.0.0.1:5173');
    console.log('Frontend preview started.');
  } else {
    console.log('Frontend already running.');
  }

  // Launch browser for screenshots
  console.log('Launching Chrome with Puppeteer...');
  browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const viewports = [
    { name: '375', width: 375, height: 812, isMobile: true, hasTouch: true },
    { name: '768', width: 768, height: 1024, isMobile: false, hasTouch: false },
    { name: '1440', width: 1440, height: 900, isMobile: false, hasTouch: false },
  ];

  for (const vp of viewports) {
    // 1. Light Mode
    console.log(`Capturing ${vp.name}px in LIGHT mode...`);
    const pageLight = await browser.newPage();
    await pageLight.setViewport({
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 2,
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
    });
    await pageLight.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
    await pageLight.goto('http://localhost:5173/', { waitUntil: 'networkidle0' });
    // Force light theme class
    await pageLight.evaluate(() => {
      document.documentElement.classList.remove('dark');
    });
    await sleep(1500); // Wait for tile rendering

    // Save full page
    const lightPath = path.join(OUT_DIR, `landing_${vp.name}px_light.png`);
    await pageLight.screenshot({ path: lightPath, fullPage: true });
    console.log(`Saved: ${lightPath}`);

    // If 375px, also save above-the-fold viewport screenshot
    if (vp.name === '375') {
      const foldPath = path.join(OUT_DIR, 'landing_375px_above_fold_light.png');
      await pageLight.screenshot({ path: foldPath, fullPage: false });
      console.log(`Saved above-fold: ${foldPath}`);
    }
    await pageLight.close();

    // 2. Dark Mode
    console.log(`Capturing ${vp.name}px in DARK mode...`);
    const pageDark = await browser.newPage();
    await pageDark.setViewport({
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 2,
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
    });
    await pageDark.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await pageDark.goto('http://localhost:5173/', { waitUntil: 'networkidle0' });
    // Force dark theme class
    await pageDark.evaluate(() => {
      document.documentElement.classList.add('dark');
    });
    await sleep(1500);

    const darkPath = path.join(OUT_DIR, `landing_${vp.name}px_dark.png`);
    await pageDark.screenshot({ path: darkPath, fullPage: true });
    console.log(`Saved: ${darkPath}`);

    if (vp.name === '375') {
      const darkFoldPath = path.join(OUT_DIR, 'landing_375px_above_fold_dark.png');
      await pageDark.screenshot({ path: darkFoldPath, fullPage: false });
      console.log(`Saved above-fold: ${darkFoldPath}`);
    }
    await pageDark.close();
  }

  console.log('All 6 screenshots captured successfully!');
  await browser.close();
  browser = null;

  // Run Lighthouse Audit
  console.log('Running Lighthouse Audit on mobile (375px)...');
  try {
    const lighthouse = (await import('lighthouse')).default;
    const chromeLauncher = await import('chrome-launcher');
    const chrome = await chromeLauncher.launch({
      chromePath: CHROME_PATH,
      chromeFlags: ['--headless', '--no-sandbox', '--disable-setuid-sandbox'],
    });

    const runnerResult = await lighthouse('http://localhost:5173/', {
      port: chrome.port,
      output: 'json',
      logLevel: 'error',
      formFactor: 'mobile',
      screenEmulation: {
        mobile: true,
        width: 375,
        height: 812,
        deviceScaleFactor: 2,
        disabled: false,
      },
    });

    await chrome.kill();

    const reportJson = JSON.parse(runnerResult.report);
    const scores = {
      performance: Math.round(reportJson.categories.performance.score * 100),
      accessibility: Math.round(reportJson.categories.accessibility.score * 100),
      bestPractices: Math.round(reportJson.categories['best-practices'].score * 100),
      seo: Math.round(reportJson.categories.seo.score * 100),
      fcp: reportJson.audits['first-contentful-paint']?.displayValue,
      lcp: reportJson.audits['largest-contentful-paint']?.displayValue,
      tbt: reportJson.audits['total-blocking-time']?.displayValue,
      cls: reportJson.audits['cumulative-layout-shift']?.displayValue,
    };

    console.log('--- LIGHTHOUSE RESULTS ---');
    console.log(JSON.stringify(scores, null, 2));

    fs.writeFileSync(
      path.join(ARTIFACT_DIR, 'lighthouse_report.json'),
      JSON.stringify(scores, null, 2),
      'utf-8'
    );
  } catch (err) {
    console.warn('Lighthouse run skipped or encountered error:', err.message);
  }

  console.log('Screenshot and audit script complete.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal error in script:', err);
  cleanup().finally(() => process.exit(1));
});
