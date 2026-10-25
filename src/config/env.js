import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.string().default('5000'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CLERK_SECRET_KEY: z.string().optional(),
  CLERK_WEBHOOK_SECRET: z.string().optional(),
  ADMIN_EMAILS: z.string().min(1, 'ADMIN_EMAILS is required in production').default('admin@example.com'),
  TRUST_PROXY_HOPS: z.string().default('1'),
  REDIS_URL: z.string().optional(),
  STORAGE_BUCKET_URL: z.string().default('https://waste-media.example.com'),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  BIN_INGEST_API_KEY: z.string().optional(),
  AI_CLASSIFIER_URL: z.string().optional(),
  AI_CLASSIFIER_KEY: z.string().optional(),
  METRICS_TOKEN: z.string().optional(),
  EMAIL_DELIVERY_ENABLED: z.enum(['true', 'false']).default('false'),
  EMAIL_DELIVERY_PROVIDER: z.enum(['smtp', 'resend']).default('smtp'),
  PUSH_DELIVERY_ENABLED: z.enum(['true', 'false']).default('false'),
  VEHICLE_LOCATION_RETENTION_DAYS: z.string().default('30'),
  ENFORCE_WARD_BOUNDARY: z.enum(['true', 'false']).default('false'),
});

/**
 * Validates the runtime environment against schema rules.
 * Fails fast by throwing or exiting in production when required variables are missing.
 */
export function validateEnv(env = process.env) {
  const result = envSchema.safeParse(env);

  if (!result.success) {
    const errorDetails = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');

    if (env.NODE_ENV === 'production') {
      throw new Error(`CRITICAL: Production environment validation failed:\n${errorDetails}`);
    } else {
      console.warn(`[env] Environment warnings:\n${errorDetails}`);
    }
    return result.data || env;
  }

  return result.data;
}

export default validateEnv;
