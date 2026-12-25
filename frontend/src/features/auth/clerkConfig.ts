import { mockMode } from '@/lib/mocks/mockMode';

const rawKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ?? '';
const validPublishableKeyPattern = /^pk_(test|live)_[A-Za-z0-9+/=_-]+$/;

export const clerkConfigError: string | null =
  !mockMode && rawKey && !validPublishableKeyPattern.test(rawKey)
    ? rawKey.startsWith('sk_')
      ? 'VITE_CLERK_PUBLISHABLE_KEY is set to a secret key (sk_...). Use the public Publishable Key (pk_test_... or pk_live_...) in Vercel, and keep the secret key only on Render.'
      : /^["'].*["']$/.test(rawKey)
        ? 'VITE_CLERK_PUBLISHABLE_KEY has quotes around it. Paste the raw pk_test_... or pk_live_... value in Vercel without quotes and redeploy.'
        : 'VITE_CLERK_PUBLISHABLE_KEY is not a valid Clerk publishable key. Copy the exact pk_test_... or pk_live_... key from your Clerk Dashboard into Vercel and redeploy.'
    : null;

if (clerkConfigError) {
  console.error(`[CleanCity Auth] ${clerkConfigError}`);
}

export const clerkPublishableKey =
  !mockMode && !clerkConfigError && rawKey ? rawKey : undefined;

export const clerkEnabled = !mockMode && Boolean(clerkPublishableKey);
