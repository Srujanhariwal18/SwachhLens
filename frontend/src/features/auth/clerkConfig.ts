const rawKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ?? '';
const validPublishableKeyPattern = /^pk_(test|live)_[A-Za-z0-9+/=_-]+$/;

export const clerkConfigError: string | null = !rawKey
  ? 'VITE_CLERK_PUBLISHABLE_KEY is not configured. Set your Clerk Publishable Key (pk_test_... or pk_live_...) in frontend/.env or Vercel Environment Variables and rebuild.'
  : !validPublishableKeyPattern.test(rawKey)
    ? rawKey.startsWith('sk_')
      ? 'VITE_CLERK_PUBLISHABLE_KEY is set to a secret key (sk_...). Use the public Publishable Key (pk_test_... or pk_live_...) in frontend/.env and Vercel, and keep the secret key only on the backend.'
      : /^["'].*["']$/.test(rawKey)
        ? 'VITE_CLERK_PUBLISHABLE_KEY has quotes around it. Paste the raw pk_test_... or pk_live_... value without quotes and rebuild.'
        : 'VITE_CLERK_PUBLISHABLE_KEY is not a valid Clerk publishable key. Copy the exact pk_test_... or pk_live_... key from your Clerk Dashboard and rebuild.'
    : null;

if (clerkConfigError) {
  console.error(`[CleanCity Auth] ${clerkConfigError}`);
}

export const clerkPublishableKey = !clerkConfigError ? rawKey : undefined;

export const clerkEnabled = Boolean(clerkPublishableKey);
