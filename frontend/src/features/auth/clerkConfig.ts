import { demoMode } from './demoMode';

export const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
export const clerkEnabled = !demoMode && Boolean(clerkPublishableKey);
