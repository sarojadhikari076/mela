import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    API_PORT: z.coerce.number().int().positive().default(4000),
    API_URL: z.url(),
    WEB_URL: z.url(),
    DASHBOARD_URL: z.url(),
    DOOR_URL: z.url(),

    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),

    BETTER_AUTH_SECRET: z.string().min(32),
    TICKET_SIGNING_SECRET: z.string().min(32),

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

    // Optional, so the app runs without a Stripe account. Payouts say they're unavailable until set.
    STRIPE_SECRET_KEY: z.string().min(1).optional(),
    STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
    STRIPE_PUBLISHABLE_KEY: z.string().min(1).optional(),
    // Each deployed event destination has its own secret. `stripe listen` uses one for both.
    STRIPE_ACCOUNT_WEBHOOK_SECRET: z.string().min(1).optional(),

    // On unless switched off, so a deployment can't forget it. Local tests run from one address.
    RATE_LIMITS: z.enum(['on', 'off']).default('on'),

    RELEASE: z.string().default('dev'),
  })
  .refine(
    ({ NODE_ENV, STRIPE_SECRET_KEY }) =>
      NODE_ENV === 'production' || !STRIPE_SECRET_KEY || /^(sk|rk)_test_/.test(STRIPE_SECRET_KEY),
    {
      path: ['STRIPE_SECRET_KEY'],
      message: 'Only a Stripe test key can be used outside production',
    },
  );

export type Env = z.infer<typeof envSchema>;

/** Fails the boot with every problem listed, rather than failing later on first use. */
export function parseEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }

  return result.data;
}
