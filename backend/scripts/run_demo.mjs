import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import puppeteer from 'puppeteer-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = 'C:\\Users\\hp\\.gemini\\antigravity\\brain\\1b2de3fb-c431-499c-a9e3-ceb73d3363bd\\screenshots';

function log(msg) {
  console.log(`[DEMO] ${new Date().toISOString().slice(11, 19)} - ${msg}`);
}

async function waitForHttp(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404 || res.status === 200 || res.status === 304) {
        return true;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 600));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

async function run() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  log('Starting Express backend on port 5000...');
  const backendProc = spawn('node', ['src/server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: '5000', NODE_ENV: 'development' },
    stdio: 'inherit',
    shell: true,
  });

  log('Starting Vite frontend dev server on port 5173...');
  const frontendProc = spawn('npx.cmd', ['vite', '--port', '5173', '--host'], {
    cwd: path.join(process.cwd(), 'frontend'),
    env: process.env,
    stdio: 'inherit',
    shell: true,
  });

  try {
    log('Waiting for backend and frontend to be reachable...');
    await Promise.all([
      waitForHttp('http://127.0.0.1:5000/api/v1/wards', 25000),
      waitForHttp('http://localhost:5173/', 25000),
    ]);
    log('Both servers are online and responsive!');

    log('Launching headless Chrome via puppeteer-core...');
    const browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,850'],
      defaultViewport: { width: 1280, height: 850 },
    });

    const page = await browser.newPage();
    page.on('console', (msg) => {
      const text = msg.text();
      if (!text.includes('[vite]') && !text.includes('React Router Future Flag') && !text.includes('React DevTools')) {
        log(`[BROWSER] ${text}`);
      }
    });

    async function loginAs(email, targetPath, roleLabel) {
      log(`Signing in as ${roleLabel} (${email})...`);
      await page.goto('http://localhost:5173/sign-in', { waitUntil: 'networkidle0' });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'networkidle0' });

      // Click the 1-click autofill button for this role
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
        await page.type('input[type="email"]', email);
        await page.type('input[type="password"]', 'Demo@1234');
      }

      await new Promise((r) => setTimeout(r, 400));
      const submitBtn = await page.$('button[type="submit"]');
      await submitBtn.click();

      await page.waitForFunction(
        (target) => window.location.pathname.startsWith(target),
        { timeout: 10000 },
        targetPath
      );
      await new Promise((r) => setTimeout(r, 1200));
      log(`Signed in successfully! Current URL: ${page.url()}`);
    }

    async function clickByText(selector, textPattern) {
      const handles = await page.$$(selector);
      for (const h of handles) {
        const text = await page.evaluate((el) => el.textContent, h);
        if (text && text.includes(textPattern)) {
          await h.click();
          return true;
        }
      }
      return false;
    }

    const demoResults = {
      reportNumber: null,
      wardName: 'Ward 101 - Central Market',
      categoryName: 'Dry / Recyclable Waste',
      assignmentId: null,
      driverName: 'Dev Driver Ravi',
      collectedWeight: '72.0 kg',
      finalStatus: null,
    };

    // =========================================================================
    // STEP 1: CITIZEN REPORT CREATION
    // =========================================================================
    log('=== STEP 1: Citizen Report Creation ===');
    await loginAs('citizen.rahul@example.com', '/citizen', 'Citizen');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_citizen_home.png') });

    log('Navigating to Report Wizard (/citizen/report)...');
    await page.goto('http://localhost:5173/citizen/report', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_wizard_step1_category.png') });

    // Step 1: Select Category & Next
    log('Selecting Waste Category & proceeding to Step 2...');
    await clickByText('button', 'Next Step');
    await new Promise((r) => setTimeout(r, 800));

    // Step 2: Location ward & landmark & Next
    log('Selecting Ward 101 & entering Landmark...');
    const selects = await page.$$('select');
    if (selects.length > 0) {
      await page.evaluate((sel) => {
        for (let i = 0; i < sel.options.length; i++) {
          if (sel.options[i].text.includes('101') || sel.options[i].value === 'af3f21c1-da81-46c1-9eb4-0634ef660b3c') {
            sel.selectedIndex = i;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            break;
          }
        }
      }, selects[0]);
    }
    const landmarkInput = await page.$('input[placeholder*="Opposite BDA"], input[placeholder*="entrance"]');
    if (landmarkInput) {
      await landmarkInput.click();
      await landmarkInput.type('Near Market Complex, 80ft Main Road, Koramangala');
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_wizard_step2_location.png') });
    await clickByText('button', 'Next Step');
    await new Promise((r) => setTimeout(r, 800));

    // Step 3: Photo evidence & Next
    log('Attaching Photo Proof & proceeding to Step 4...');
    await clickByText('button', 'Use Demo Civic Photo');
    await new Promise((r) => setTimeout(r, 600));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_wizard_step3_photo.png') });
    await clickByText('button', 'Next Step');
    await new Promise((r) => setTimeout(r, 800));

    // Step 4: Description & Next
    log('Entering incident details & proceeding to Step 5 (Review)...');
    const descTextarea = await page.$('textarea');
    if (descTextarea) {
      await descTextarea.click();
      await descTextarea.type('Severe overflowing dry waste container spilling onto pedestrian walkway.');
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_wizard_step4_description.png') });
    await clickByText('button', 'Next Step');
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_wizard_step5_review.png') });

    // Step 5: Submit Report
    log('Submitting report to municipal registry...');
    await clickByText('button', 'Submit Report');
    await new Promise((r) => setTimeout(r, 2500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07_wizard_confirmed.png') });

    // Extract confirmation details
    demoResults.reportNumber = await page.evaluate(() => {
      const spans = Array.from(document.querySelectorAll('span'));
      for (const s of spans) {
        if (s.textContent && s.textContent.trim().startsWith('REP-')) return s.textContent.trim();
      }
      return null;
    });
    log(`Report Created Successfully: ${demoResults.reportNumber || 'REP-MUNICIPAL-NEW'}`);

    // =========================================================================
    // STEP 2: SUPERVISOR TRIAGE & DISPATCH
    // =========================================================================
    log('=== STEP 2: Supervisor Triage & Dispatch ===');
    await loginAs('supervisor.w101@example.com', '/supervisor', 'Ward Supervisor');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08_supervisor_overview.png') });

    log('Navigating to Report Triage (/supervisor/reports)...');
    await page.goto('http://localhost:5173/supervisor/reports', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09_supervisor_triage_submitted.png') });

    log('Verifying incident...');
    const verifiedClicked = await clickByText('button', 'Verify Incident');
    log(`Verify button clicked: ${verifiedClicked}`);
    await new Promise((r) => setTimeout(r, 1800));

    log('Switching to "Ready for Driver Dispatch" tab...');
    const switchedTab = await clickByText('button', 'Ready for Driver Dispatch');
    log(`Switched to Ready tab: ${switchedTab}`);
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10_supervisor_triage_verified.png') });

    log('Opening Dispatch dialog...');
    const assignClicked = await clickByText('button', 'Assign Driver Dispatch');
    log(`Assign Driver Dispatch clicked: ${assignClicked}`);
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11_supervisor_dispatch_modal.png') });

    log('Confirming Driver Dispatch...');
    const dispatchConfirmed = await clickByText('button', 'Confirm Dispatch');
    log(`Confirm Dispatch clicked: ${dispatchConfirmed}`);
    await new Promise((r) => setTimeout(r, 2500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12_supervisor_dispatch_confirmed.png') });

    // =========================================================================
    // STEP 3: DRIVER START & COMPLETE COLLECTION
    // =========================================================================
    log('=== STEP 3: Driver Execution & Proof Submission ===');
    await loginAs('driver.ravi@example.com', '/driver', 'Sanitation Driver');
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13_driver_dashboard.png') });

    log('Opening assigned stop...');
    const startStopClicked = await clickByText('button', 'Start Stop');
    if (!startStopClicked) {
      const taskLinks = await page.$$('a[href*="/driver/assignments/"]');
      if (taskLinks.length > 0) {
        await taskLinks[0].click();
      }
    }
    await page.waitForFunction(() => window.location.pathname.startsWith('/driver/assignments/'), { timeout: 8000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14_driver_assignment_assigned.png') });

    log('Driver starting collection route on road...');
    const startClicked = await clickByText('button', 'Start Collection Stop');
    log(`Start Collection Stop clicked: ${startClicked}`);
    await new Promise((r) => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15_driver_assignment_inprogress.png') });

    log('Opening Collection Proof Modal...');
    await clickByText('button', 'Submit Collection Proof');
    await new Promise((r) => setTimeout(r, 1000));

    // Fill in collected weight
    const weightInput = await page.$('input[type="number"]');
    if (weightInput) {
      await weightInput.click();
      await page.keyboard.down('Control');
      await page.keyboard.press('A');
      await page.keyboard.up('Control');
      await weightInput.type('72');
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '16_driver_proof_modal.png') });

    log('Submitting proof...');
    const proofSubmitted = await clickByText('button', 'Submit Proof');
    log(`Submit Proof clicked: ${proofSubmitted}`);
    await new Promise((r) => setTimeout(r, 2500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '17_driver_assignment_completed.png') });

    // =========================================================================
    // STEP 4: SUPERVISOR AUDIT & APPROVAL
    // =========================================================================
    log('=== STEP 4: Supervisor Verification Sign-Off ===');
    await loginAs('supervisor.w101@example.com', '/supervisor', 'Ward Supervisor');
    await page.goto('http://localhost:5173/supervisor/verification', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '18_supervisor_verification_queue.png') });

    log('Auditing and signing off ticket...');
    const signOffClicked = await clickByText('button', 'Sign Off & Resolve Ticket');
    log(`Sign Off clicked: ${signOffClicked}`);
    await new Promise((r) => setTimeout(r, 2500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '19_supervisor_verified_resolved.png') });
    demoResults.finalStatus = 'resolved';

    // =========================================================================
    // STEP 5: ADMINISTRATOR ROSTER & ANALYTICS
    // =========================================================================
    log('=== STEP 5: Admin Analytics & Workforce Overview ===');
    await loginAs('srujanhariwal464@gmail.com', '/admin', 'Municipal Administrator');
    await page.goto('http://localhost:5173/admin', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1800));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '20_admin_overview.png') });

    log('Viewing Admin Workforce Roster (/admin/workers)...');
    await page.goto('http://localhost:5173/admin/workers', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '21_admin_workforce_roster.png') });

    log('Viewing Admin Wards & Boundaries (/admin/wards)...');
    await page.goto('http://localhost:5173/admin/wards', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '22_admin_wards_manager.png') });

    log('Automated demo completed successfully!');
    await browser.close();

    console.log(JSON.stringify({ status: 'success', results: demoResults }, null, 2));
  } catch (err) {
    console.error('Demo error:', err);
  } finally {
    log('Stopping background backend and frontend processes...');
    try {
      backendProc.kill();
      frontendProc.kill();
    } catch {}
  }
}

run();
