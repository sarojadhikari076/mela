import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  API_PORT: z.coerce.number().int().positive().default(4000),
  API_URL: z.url(),
  WEB_URL: z.url(),
  DASHBOARD_URL: z.url(),

  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),

  BETTER_AUTH_SECRET: z.string().min(32),

  STORAGE_ENDPOINT: z.url(),
  STORAGE_REGION: z.string().min(1),
  STORAGE_ACCESS_KEY_ID: z.string().min(1),
  STORAGE_SECRET_ACCESS_KEY: z.string().min(1),
  STORAGE_UPLOADS_BUCKET: z.string().min(1),
  STORAGE_PUBLIC_BUCKET: z.string().min(1),
  STORAGE_PUBLIC_URL: z.url(),

  // Mailpit's send API locally. Resend replaces it at the release gate.
  MAILPIT_URL: z.url().default('http://localhost:8025'),
  EMAIL_FROM: z.string().min(1).default('hello@ticketpulse.local'),

  RELEASE: z.string().default('dev'),
});

export type Env = z.infer<typeof envSchema>;

/** Fails the boot with every problem listed, rather than failing later on first use. */
export function parseEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }

  return result.data;
}
