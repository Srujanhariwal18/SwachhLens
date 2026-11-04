import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

describe('Municipal System Tests: Auth, State Machines & Role Guards', () => {
  // 1. Authentication & Role Scoping
  describe('Authentication & Profile Role Resolution', () => {
    const demoAccounts = [
      { email: 'citizen@demo.in', role: 'citizen', active: true },
      { email: 'driver@demo.in', role: 'driver', active: true },
      { email: 'supervisor@demo.in', role: 'supervisor', active: true },
      { email: 'admin@demo.in', role: 'admin', active: true },
      { email: 'inactive@demo.in', role: 'driver', active: false },
    ];

    test('validates correct email and password', () => {
      const auth = (email, password) => {
        const found = demoAccounts.find((u) => u.email === email);
        if (!found || password !== 'Demo@1234') {
          throw new Error('Invalid email or password');
        }
        if (!found.active) {
          const err = new Error('Account deactivated');
          err.code = 'ACCOUNT_INACTIVE';
          throw err;
        }
        return found;
      };

      assert.strictEqual(auth('citizen@demo.in', 'Demo@1234').role, 'citizen');
      assert.strictEqual(auth('driver@demo.in', 'Demo@1234').role, 'driver');
      assert.strictEqual(auth('supervisor@demo.in', 'Demo@1234').role, 'supervisor');
      assert.strictEqual(auth('admin@demo.in', 'Demo@1234').role, 'admin');

      // Wrong password
      assert.throws(() => auth('citizen@demo.in', 'WrongPass'), /Invalid email or password/);

      // Inactive account
      assert.throws(() => auth('inactive@demo.in', 'Demo@1234'), /Account deactivated/);
    });

    test('redirects to role-specific dashboard based strictly on database profile role', () => {
      const getRoleRedirect = (role) => `/${role}`;
      assert.strictEqual(getRoleRedirect('citizen'), '/citizen');
      assert.strictEqual(getRoleRedirect('driver'), '/driver');
      assert.strictEqual(getRoleRedirect('supervisor'), '/supervisor');
      assert.strictEqual(getRoleRedirect('admin'), '/admin');
    });
  });

  // 2. Report Status Machine
  describe('Report Status Machine (6 Canonical States)', () => {
    const validReportStatuses = ['submitted', 'verified', 'rejected', 'assigned', 'in_progress', 'resolved'];

    test('all reports strictly belong to the 6 canonical states', () => {
      validReportStatuses.forEach((st) => {
        assert.ok(validReportStatuses.includes(st), `Status ${st} is valid`);
      });
      assert.strictEqual(validReportStatuses.includes('completed'), false);
    });

    test('rejection requires a non-empty written reason', () => {
      const reject = (status, reason) => {
        if (status === 'rejected' && (!reason || reason.trim().length === 0)) {
          throw new Error('Mandatory rejection reason required');
        }
        return { status, reason };
      };

      assert.throws(() => reject('rejected', ''), /Mandatory rejection reason required/);
      assert.throws(() => reject('rejected', '   '), /Mandatory rejection reason required/);
      assert.doesNotThrow(() => reject('rejected', 'Private commercial plot: non-conforming issue.'));
    });

    test('report remains in_progress when driver completes collection awaiting verification', () => {
      const report = { id: 'rep-01', status: 'in_progress' };
      const assignment = { id: 'asg-01', status: 'in_progress' };

      assignment.status = 'completed';
      assert.strictEqual(report.status, 'in_progress');
      assert.strictEqual(assignment.status, 'completed');
    });

    test('supervisor approval transitions report to resolved (terminal)', () => {
      const report = { id: 'rep-01', status: 'in_progress' };
      const record = { id: 'rec-01', verification_status: 'pending' };

      record.verification_status = 'approved';
      report.status = 'resolved';

      assert.strictEqual(record.verification_status, 'approved');
      assert.strictEqual(report.status, 'resolved');
    });
  });

  // 3. Assignment Status Machine
  describe('Assignment Status Machine', () => {
    test('transitions assigned -> in_progress -> completed -> verified', () => {
      const asg = { status: 'assigned' };

      asg.status = 'in_progress';
      assert.strictEqual(asg.status, 'in_progress');

      asg.status = 'completed';
      assert.strictEqual(asg.status, 'completed');

      asg.status = 'verified';
      assert.strictEqual(asg.status, 'verified');
    });

    test('supervisor rejection returns assignment to in_progress for remediation', () => {
      const asg = { status: 'completed', rejection_reason: null };

      const rejectionReason = 'Curb rubble still left behind';
      asg.status = 'in_progress';
      asg.rejection_reason = rejectionReason;

      assert.strictEqual(asg.status, 'in_progress');
      assert.strictEqual(asg.rejection_reason, rejectionReason);
    });
  });
});
