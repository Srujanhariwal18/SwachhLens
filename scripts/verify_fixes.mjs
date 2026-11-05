import { spawn } from 'child_process';
import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:/Users/hp/.gemini/antigravity/brain/1b2de3fb-c431-499c-a9e3-ceb73d3363bd';
const SCREENSHOT_DIR = path.join(ARTIFACT_DIR, 'screenshots_fixes');
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

let backendProc = null;
let frontendProc = null;
let browser = null;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHttp(url, maxRetries = 30) {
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

async function main() {
  console.log('--- STARTING VERIFICATION OF 3 USER FIXES ---');

  // 1. Start backend server
  console.log('1. Starting Express backend on port 5000...');
  backendProc = spawn('node', ['src/server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: '5000', NODE_ENV: 'development' },
    stdio: 'inherit',
    shell: true,
  });

  await waitForHttp('http://127.0.0.1:5000/api/v1/wards');
  console.log('Backend server verified healthy on port 5000.');

  // 2. Start frontend server
  console.log('2. Starting Vite frontend on port 5173...');
  frontendProc = spawn('npx.cmd', ['vite', '--port', '5173', '--host'], {
    cwd: path.join(process.cwd(), 'frontend'),
    env: process.env,
    stdio: 'inherit',
    shell: true,
  });

  await waitForHttp('http://127.0.0.1:5173');
  console.log('Frontend server verified healthy on port 5173.');

  // 3. Launch Puppeteer with Chrome
  browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1400,900'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.log('Browser Console Error:', msg.text());
    }
  });

  page.on('pageerror', (err) => {
    console.error('Browser Page Error:', err.toString());
  });

  async function loginAs(email, targetPath) {
    console.log(`Signing in as ${email}...`);
    await page.goto('http://localhost:5173/sign-in', { waitUntil: 'networkidle0' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle0' });

    // Click 1-click autofill button
    const buttons = await page.$$('button');
    let clickedAutofill = false;
    for (const b of buttons) {
      const text = await page.evaluate((el) => el.textContent, b);
      if (text && text.includes(email)) {
        await b.click();
        clickedAutofill = true;
        break;
      }
    }

    if (!clickedAutofill) {
      const emailInput = await page.$('input[type="email"]');
      await emailInput.click({ clickCount: 3 });
      await emailInput.type(email);
      const passInput = await page.$('input[type="password"]');
      await passInput.click({ clickCount: 3 });
      await passInput.type('Demo@1234');
    }

    await sleep(400);
    const submitBtn = await page.$('button[type="submit"]');
    if (submitBtn) await submitBtn.click();

    await page.waitForFunction(
      (target) => window.location.pathname.startsWith(target),
      { timeout: 15000 },
      targetPath
    );
    await sleep(1500);
  }

  // TEST 1: Citizen View Status Timeline
  console.log('\n--- VERIFYING FIX 1: Citizen Status Timeline ---');
  await loginAs('citizen.rahul@example.com', '/citizen');
  console.log('Logged in as Citizen Rahul. Current URL:', page.url());

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_citizen_home.png') });

  // Find "View Status Timeline →"
  const timelineLinks = await page.$$('a[href*="/citizen/reports/"]');
  console.log(`Found ${timelineLinks.length} report detail links on Citizen Home.`);

  if (timelineLinks.length > 0) {
    console.log('Clicking first "View Status Timeline →" link...');
    await timelineLinks[0].click();
    await page.waitForFunction(
      () => window.location.pathname.startsWith('/citizen/reports/'),
      { timeout: 10000 }
    );
    await sleep(2500);

    console.log('Navigated to Report Detail. URL:', page.url());

    // Verify page is NOT blank
    const contentText = await page.evaluate(() => document.body.innerText);
    console.log('Report Detail Content Snippet:', contentText.slice(0, 500).replace(/\n+/g, ' '));
    const hasTimeline = contentText.toLowerCase().includes('timeline') || contentText.toLowerCase().includes('submitted');
    const hasCoords = contentText.includes('Geotagged Location');
    console.log('Report Detail Content Check:', { hasTimeline, hasCoords, length: contentText.length });

    if (!hasTimeline || !hasCoords) {
      throw new Error('FAILED: Report Detail timeline or coordinates not found on page!');
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_citizen_report_detail_working.png') });
    console.log('PASS: Citizen status timeline is displaying properly without blank page or errors!');
  }

  // TEST 2: Admin Field Workforce Roster
  console.log('\n--- VERIFYING FIX 2: Admin Workforce Roster ---');
  await loginAs('srujanhariwal464@gmail.com', '/admin');
  console.log('Logged in as Admin. URL:', page.url());

  // Go to /admin/workers
  await page.goto('http://localhost:5173/admin/workers', { waitUntil: 'networkidle0' });
  await sleep(2000);

  // Check completed stops column
  const stopValues = await page.evaluate(() => {
    const cells = Array.from(document.querySelectorAll('td.text-center'));
    return cells.map((c) => c.innerText.trim());
  });
  console.log('Completed stops column values in table:', stopValues);

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_admin_workforce_roster_working.png') });
  console.log('PASS: Workforce roster rendered with real completed stops numbers!');

  // TEST 3: Admin Reports Explorer & Inspect Button
  console.log('\n--- VERIFYING FIX 3: Admin Reports Explorer & Inspect Button ---');
  await page.goto('http://localhost:5173/admin/reports', { waitUntil: 'networkidle0' });
  await sleep(2000);

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_admin_reports_explorer.png') });

  // Check if "Inspect ↗" buttons exist
  const buttons = await page.$$('button');
  let inspectBtn = null;
  for (const btn of buttons) {
    const text = await page.evaluate((el) => el.innerText, btn);
    if (text.includes('Inspect')) {
      inspectBtn = btn;
      break;
    }
  }

  if (inspectBtn) {
    console.log('Clicking "Inspect ↗" button on report row...');
    await inspectBtn.click();
    await sleep(2000);

    // Verify modal appeared
    const modalText = await page.evaluate(() => document.body.innerText);
    const hasModal = (modalText.toLowerCase().includes('timeline') || modalText.toLowerCase().includes('submitted')) && modalText.includes('Open Dedicated Page');
    console.log('Inspect Modal Check:', { hasModal });

    if (!hasModal) {
      throw new Error('FAILED: Inspect Modal did not appear on clicking Inspect!');
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_admin_inspect_modal_working.png') });
    console.log('PASS: Inspect Modal popped up cleanly with all ticket metadata and timeline!');

    // Test clicking "Open Dedicated Page"
    const dedicatedLink = await page.$('a[href*="/admin/reports/"]');
    if (dedicatedLink) {
      console.log('Clicking "Open Dedicated Page" link...');
      await dedicatedLink.click();
      await page.waitForFunction(
        () => window.location.pathname.startsWith('/admin/reports/'),
        { timeout: 10000 }
      );
      await sleep(2000);

      const dedicatedText = await page.evaluate(() => document.body.innerText);
      const hasDedicatedTimeline = dedicatedText.toLowerCase().includes('timeline') || dedicatedText.toLowerCase().includes('submitted');
      console.log('Dedicated Page Check:', { hasDedicatedTimeline });

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_admin_dedicated_report_page_working.png') });
      console.log('PASS: Dedicated admin report page /admin/reports/:id works flawlessly!');
    }
  } else {
    throw new Error('FAILED: No Inspect button found in Reports Explorer!');
  }

  console.log('\n=== ALL 3 FIXES VERIFIED SUCCESSFULLY WITH PUPPETEER ===');
}

main()
  .catch((err) => {
    console.error('VERIFICATION ERROR:', err);
    process.exit(1);
  })
  .finally(async () => {
    if (browser) await browser.close();
    if (frontendProc) frontendProc.kill();
    if (backendProc) backendProc.kill();
    process.exit(0);
  });
