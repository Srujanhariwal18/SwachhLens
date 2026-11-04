import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function findFrontendDir() {
  const candidates = [
    path.resolve('ECO-WATCH-Frontend'),
    path.resolve('..', 'ECO-WATCH-Frontend'),
    path.join(process.cwd(), 'ECO-WATCH-Frontend'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

const FRONTEND_DIR = findFrontendDir();
const FRONTEND_SRC = FRONTEND_DIR ? path.join(FRONTEND_DIR, 'src') : null;
const FRONTEND_DIST = FRONTEND_DIR ? path.join(FRONTEND_DIR, 'dist') : null;

describe('ECO-WATCH Mock Data Removal & Real Persistence Audit', { skip: !FRONTEND_DIR ? 'Legacy ECO-WATCH-Frontend directory is not present' : false }, () => {
  it('1. Verifies no mock data sources are imported by frontend context or pages', () => {
    const filesToCheck = [
      path.join(FRONTEND_SRC, 'context', 'EcoWatchContext.tsx'),
      path.join(FRONTEND_SRC, 'components', 'citizen', 'CitizenDashboard.tsx'),
      path.join(FRONTEND_SRC, 'components', 'staff', 'StaffDashboard.tsx'),
      path.join(FRONTEND_SRC, 'components', 'admin', 'AdminDashboard.tsx'),
      path.join(FRONTEND_SRC, 'components', 'citizen', 'ReportWasteModal.tsx'),
      path.join(FRONTEND_SRC, 'components', 'layout', 'Navbar.tsx'),
      path.join(FRONTEND_SRC, 'App.tsx'),
    ];

    for (const file of filesToCheck) {
      assert.ok(fs.existsSync(file), `File must exist: ${file}`);
      const content = fs.readFileSync(file, 'utf8');

      assert.ok(!content.includes("from '../data/mockData'"), `${file} must not import from mockData`);
      assert.ok(!content.includes("from '../../data/mockData'"), `${file} must not import from mockData`);
      assert.ok(!content.includes('INITIAL_USERS'), `${file} must not use INITIAL_USERS`);
      assert.ok(!content.includes('INITIAL_WORKERS'), `${file} must not use INITIAL_WORKERS`);
      assert.ok(!content.includes('INITIAL_REPORTS'), `${file} must not use INITIAL_REPORTS`);
      assert.ok(!content.includes('INITIAL_NOTIFICATIONS'), `${file} must not use INITIAL_NOTIFICATIONS`);
      assert.ok(!content.includes('DemoWalkthroughBar'), `${file} must not use DemoWalkthroughBar`);
    }
  });

  it('2. Verifies localStorage/sessionStorage persistence for business records is removed', () => {
    const contextContent = fs.readFileSync(path.join(FRONTEND_SRC, 'context', 'EcoWatchContext.tsx'), 'utf8');

    assert.ok(!contextContent.includes('ecowatch_reports'), 'EcoWatchContext must not store ecowatch_reports in localStorage');
    assert.ok(!contextContent.includes('ecowatch_workers'), 'EcoWatchContext must not store ecowatch_workers in localStorage');
    assert.ok(!contextContent.includes('ecowatch_notifications'), 'EcoWatchContext must not store ecowatch_notifications in localStorage');
  });

  it('3. Verifies CitizenDashboard does not contain fake user-1 fallback or <=10 reports bypass', () => {
    const citizenContent = fs.readFileSync(path.join(FRONTEND_SRC, 'components', 'citizen', 'CitizenDashboard.tsx'), 'utf8');

    assert.ok(!citizenContent.includes("userId === 'user-1'"), 'CitizenDashboard must not hardcode user-1 fallback');
    assert.ok(!citizenContent.includes('reports.length <= 10'), 'CitizenDashboard must not show all reports if <= 10');
  });

  it('4. Verifies StaffDashboard does not fall back to workers[0]', () => {
    const staffContent = fs.readFileSync(path.join(FRONTEND_SRC, 'components', 'staff', 'StaffDashboard.tsx'), 'utf8');

    assert.ok(!staffContent.includes('workers[0]'), 'StaffDashboard must not fall back to workers[0]');
  });

  it('5. Verifies mockData.ts contains 0 mock records', () => {
    const mockDataContent = fs.readFileSync(path.join(FRONTEND_SRC, 'data', 'mockData.ts'), 'utf8');

    assert.ok(mockDataContent.includes('INITIAL_USERS: User[] = [];'), 'INITIAL_USERS must be empty');
    assert.ok(mockDataContent.includes('INITIAL_WORKERS: Worker[] = [];'), 'INITIAL_WORKERS must be empty');
    assert.ok(mockDataContent.includes('INITIAL_REPORTS: WasteReport[] = [];'), 'INITIAL_REPORTS must be empty');
    assert.ok(mockDataContent.includes('INITIAL_NOTIFICATIONS: AppNotification[] = [];'), 'INITIAL_NOTIFICATIONS must be empty');
  });

  it('6. Verifies no backend credentials or secrets are leaked into frontend distribution bundle', () => {
    const distAssetsDir = path.join(FRONTEND_DIST, 'assets');
    assert.ok(fs.existsSync(distAssetsDir), 'Frontend dist assets must exist');

    const files = fs.readdirSync(distAssetsDir);
    const jsFiles = files.filter(f => f.endsWith('.js'));
    assert.ok(jsFiles.length > 0, 'Production JS bundle must be present');

    for (const jsFile of jsFiles) {
      const code = fs.readFileSync(path.join(distAssetsDir, jsFile), 'utf8');

      assert.ok(!code.includes('postgresql://'), `Database connection URL must not be in bundle ${jsFile}`);
      assert.ok(!code.includes('SUPABASE_SERVICE_ROLE_KEY'), `Service role key must not be in bundle ${jsFile}`);
      assert.ok(!code.includes('CLERK_SECRET_KEY'), `Clerk secret key must not be in bundle ${jsFile}`);
      assert.ok(!code.includes('CLERK_WEBHOOK_SECRET'), `Webhook secret must not be in bundle ${jsFile}`);
    }
  });
});
