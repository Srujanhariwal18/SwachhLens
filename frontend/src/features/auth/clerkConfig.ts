import { mockMode } from '@/lib/mocks/mockMode';

export const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
export const clerkEnabled = !mockMode && Boolean(clerkPublishableKey);
