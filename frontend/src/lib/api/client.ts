/**
 * Unified Typed API Client
 * Makes standard HTTP calls intercepted by MSW (mock mode) or handled by real backend.
 * All requests enforce envelope format: { status: "success", data } | { status: "error", message }
 */

// BACKEND-SWAP: In production, points to Express or Supabase Edge Functions URL
import { demoMode } from '@/features/auth/demoMode';

const configuredBase = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
const apiBase = /^https?:\/\/[^/]+$/i.test(configuredBase)
  ? configuredBase + '/api/v1'
  : configuredBase || '/api/v1';

// The development server forwards API calls so local previews use the same origin.
export const API_BASE_URL = demoMode ? '/api/v1'
  : import.meta.env.DEV && /^https?:\/\//i.test(apiBase)
    ? '/api/v1'
    : apiBase;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number = 500) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// Global token getter reference set by AuthProvider
let globalTokenGetter: (() => Promise<string | null>) | null = null;

export function registerAuthTokenGetter(getter: () => Promise<string | null>) {
  globalTokenGetter = getter;
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  // Attach the token for the current session.
  const anonymous = endpoint.startsWith('/public/') ||
    endpoint === '/auth/sign-in' || endpoint === '/auth/sign-up' ||
    ((options.method ?? 'GET') === 'GET' && /^\/(?:wards|bins|categories)(?:\/|\?|$)/.test(endpoint));
  if (globalTokenGetter && !anonymous && !headers.has('Authorization')) {
    try {
      const token = await globalTokenGetter();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    } catch (err) {
      console.warn('Could not acquire auth token for API request', err);
    }
  }

  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 204) return undefined as T;

  // Handle binary downloads.
  const contentType = response.headers.get('content-type');
  if (response.ok && (contentType?.includes('text/csv') || contentType?.startsWith('image/'))) {
    const blob = await response.blob();
    return blob as unknown as T;
  }

  let json: any;
  try {
    json = await response.json();
  } catch (err) {
    throw new ApiError(`Failed to parse response: ${response.statusText}`, response.status);
  }

  if (!response.ok || json.status === 'error') {
    const errorMsg = json.message || response.statusText || 'An error occurred';
    throw new ApiError(errorMsg, response.status);
  }

  if (json.pagination && Array.isArray(json.data)) {
    Object.defineProperty(json.data, '_pagination', {
      value: json.pagination,
      enumerable: false,
      configurable: true,
    });
  }

  return json.data as T;
}

