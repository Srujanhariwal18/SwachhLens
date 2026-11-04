# Backend Connection & Integration Guide: Phase 2 Handover

This guide provides a step-by-step engineering checklist for connecting the production React frontend (`frontend-v2`) to the live canonical backend (Express 5 REST API / Supabase Edge Functions with PostgreSQL and Clerk authentication).

---

## 1. Summary of Architecture for Swapping Backend

Every component in the application interacts **exclusively** with typed functions exported from `@/lib/api`. No UI component makes raw `fetch()` calls or touches mock data directly.

Switching from mock mode to the real backend requires only **three isolated steps**:
1. Disable MSW and point `VITE_API_URL` to your live gateway in `.env`.
2. Swap the mock `AuthProvider` and authentication routes (`/sign-in`, `/sign-up`) with `@clerk/clerk-react`.
3. Verify request/response payloads against `docs/API_CONTRACT.md`.

---

## 2. Step-by-Step Transition Checklist

### Step 1: Environment Variables Update
Edit `.env` (or set environment variables on your hosting provider):

```env
# Disable browser MSW interceptor
VITE_USE_MOCK=false

# Point to canonical Express 5 API or Supabase Edge Functions gateway
VITE_API_URL=http://localhost:5000/api/v1
# Or for Supabase Edge Functions:
# VITE_API_URL=https://<project-ref>.supabase.co/functions/v1

# Real Clerk Publishable Key
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
```

### Step 2: MSW Bootstrap Check (`src/lib/mocks/browser.ts` & `src/main.tsx`)
In `src/lib/mocks/browser.ts`, the mock worker automatically exits early when `VITE_USE_MOCK !== 'true'`:
```typescript
// // BACKEND-SWAP: In production with real backend, VITE_USE_MOCK will be false
if (import.meta.env.VITE_USE_MOCK !== 'true') {
  return;
}
```
All HTTP requests will now bypass MSW and flow directly to the live server.

### Step 3: Swapping `SignInPage.tsx` and `SignUpPage.tsx` with Clerk
In Phase 2 when connecting Clerk:
1. Replace `/sign-in` with Clerk's `<SignIn />` component (or `<SignIn routing="path" path="/sign-in" />`).
2. Replace `/sign-up` with Clerk's `<SignUp />` component.
3. The collapsible "Demo accounts" helper panel in `SignInPage.tsx` is automatically omitted in production because it is gated by `VITE_USE_MOCK === 'true'`.

### Step 4: Swapping `AuthProvider.tsx` with Clerk
Located at `src/features/auth/AuthProvider.tsx` marked with `// BACKEND-SWAP:` flags.

Replace the mock provider with Clerk's `<ClerkProvider>` and query the user's authoritative PostgreSQL database profile:
```tsx
import { ClerkProvider, useAuth as useClerkAuth, useUser as useClerkUser } from '@clerk/clerk-react';

export function ClerkAuthProviderBridge({ children }: { children: React.ReactNode }) {
  const { isSignedIn, isLoaded, getToken } = useClerkAuth();
  const { user: clerkUser } = useClerkUser();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (isSignedIn && clerkUser) {
      // Register token getter so apiClient automatically passes Authorization: Bearer <token>
      registerAuthTokenGetter(getToken);

      // Fetch authoritative role from DB profile
      apiClient<UserProfile>('/auth/me').then(setProfile);
    }
  }, [isSignedIn, clerkUser, getToken]);

  return (
    <AuthContext.Provider
      value={{
        user: profile,
        role: profile?.role || null,
        isLoaded,
        isSignedIn: Boolean(isSignedIn),
        signIn: async () => {}, // Handled by Clerk UI
        signUp: async () => {}, // Handled by Clerk UI
        signOut: () => window.Clerk?.signOut(),
        getToken,
        refreshProfile: async () => {},
        activeWardId: profile?.ward_id || null,
        setActiveWardId: () => {},
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
```

---

## 3. Genuine Backend Contract Gaps Identified (Deliverable 4)

During the comprehensive review of `docs/API_CONTRACT.md` against real civic workflow requirements, the following genuine gaps were identified:

| API Feature | Status in `API_CONTRACT.md` | Gap Details & Recommended Backend Endpoint |
| :--- | :--- | :--- |
| **Current User / Role Profile** | Partial (`PATCH /reports/me`) | The contract mentions `GET /reports/me` for profile updates, but does not specify a clean `GET /auth/me` schema that returns the user's authoritative role and assigned ward IDs (`{ id, role, ward_id, assigned_ward_ids }`).<br>👉 *Recommendation:* Expose `GET /api/v1/auth/me`. |
| **Public Stats Endpoint** | Missing | The public landing page requires aggregated metrics (resolved reports count, active in-progress incidents, active wards, clean rate %) that can be viewed without logging in.<br>👉 *Recommendation:* Expose public `GET /api/v1/public/stats`. |
| **Report Dispatch Endpoint** | Missing in Section 4.B | Section 4.B defines `PATCH /reports/:id/status`, but doesn't define how a supervisor assigns a driver. Meanwhile, Section 4.C has `GET /driver-dashboard`.<br>👉 *Recommendation:* Expose `POST /api/v1/assignments` accepting `{ report_id, driver_id, scheduled_date, notes }` to create the assignment record and transition report to `assigned`. |
| **Photo Upload / Storage** | Missing | The contract assumes photo URLs (e.g. `https://storage.example.com/...`) exist, but provides no endpoint for client image upload or pre-signed URLs.<br>👉 *Recommendation:* Provide `POST /api/v1/storage/upload` or pre-signed S3/Supabase upload URLs. |
| **Supervisor Ward History** | Present in Contract | `GET /api/v1/admin/audit/supervisors` is implemented and matches contract Section 4.E.9. |
| **Read-Only Workers Directory** | Present in Contract | `GET /api/v1/admin/workers` is implemented and matches contract Section 4.E.4 / Feature Matrix. |

---

## 4. Verification & Testing Checklist Before Release

- [ ] Ensure CORS is enabled on the backend gateway for the frontend origin (`http://localhost:5173` or production domain).
- [ ] Confirm Clerk JWT validation middleware extracts `sub` (Clerk User ID) and resolves the user's role from the PostgreSQL `profiles` table.
- [ ] Test that rate limit responses (HTTP 429) gracefully show the UI retry button.
- [ ] Confirm CSV export (`GET /reports/export/csv`) includes `Content-Disposition: attachment`.
