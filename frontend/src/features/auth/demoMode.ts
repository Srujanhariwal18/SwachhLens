import { DEMO_ACCOUNTS } from './demoAccounts';

const demoSessionKey = 'pwm_v2_demo_mode';
const demoRole = window.location.pathname === '/sign-in'
  ? new URLSearchParams(window.location.search).get('demo')
  : null;

export const requestedDemo = DEMO_ACCOUNTS.find((account) => account.role === demoRole);
export const demoMode = Boolean(
  requestedDemo || sessionStorage.getItem(demoSessionKey) === 'true' || import.meta.env.VITE_USE_MOCK === 'true'
);

export function enterDemoMode() {
  sessionStorage.setItem(demoSessionKey, 'true');
}

export function leaveDemoMode() {
  sessionStorage.removeItem(demoSessionKey);
}
