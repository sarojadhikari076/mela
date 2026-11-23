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
    // Connections this process may hold open to the pooler. See `createDatabaseAdapter`.
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    REDIS_URL: z.url(),

    BETTER_AUTH_SECRET: z.string().min(32),
    TICKET_SIGNING_SECRET: z.string().min(32),
    // Ticket keys by id, `k2=<secret>,k1=<secret>`, and the one new tickets are signed with
    // (decision 1060). Unset, the one key is k1, `TICKET_SIGNING_SECRET`.
    TICKET_SIGNING_KEYS: z.string().optional(),
    TICKET_SIGNING_KEY_ID: z.string().default('k1'),
    // How long public listings and searches are kept for everyone (decision 1062). 0 keeps
    // nothing, which the integration suite runs with and an outage of stale results could use.
    DISCOVERY_CACHE_SECONDS: z.coerce.number().int().min(0).max(600).default(30),
    // The keys that seal organisers' bank account numbers, `id:base64` pairs, newest first
    // (decision 809). Unset, numbers are sealed under a key derived from BETTER_AUTH_SECRET, which
    // then can't be rotated without `pnpm payouts:reseal` first. `AccountSeal` checks the format.
    PAYOUT_SEAL_KEYS: z.string().optional(),

    STORAGE_ENDPOINT: z.url(),
    STORAGE_REGION: z.string().min(1),
    STORAGE_ACCESS_KEY_ID: z.string().min(1),
    STORAGE_SECRET_ACCESS_KEY: z.string().min(1),
    STORAGE_UPLOADS_BUCKET: z.string().min(1),
    STORAGE_PUBLIC_BUCKET: z.string().min(1),
    STORAGE_PUBLIC_URL: z.url(),

    // Mailpit's send API locally. A Resend key replaces it wherever one is set, which every
    // deployed environment has, because production refuses to boot without one.
    MAILPIT_URL: z.url().default('http://localhost:8025'),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1).default('hello@mela.local'),
    EMAIL_FROM_NAME: z.string().min(1).default('Mela'),
    // Where a buyer's reply goes. Organisations have no support address yet (doc 16), so unset
    // means replies reach whatever EMAIL_FROM accepts.
    EMAIL_REPLY_TO: z.string().min(1).optional(),

    // Mela's own social accounts, each a full https address, named in every email's footer once
    // set (decision 650). The storefront reads the same variables for its footer (decision 584).
    // Anything but an https address is left out rather than refused, as the storefront does, so a
    // typo in a link can't stop the API from booting.
    SOCIAL_FACEBOOK: z.string().optional(),
    SOCIAL_INSTAGRAM: z.string().optional(),
    SOCIAL_TIKTOK: z.string().optional(),
    SOCIAL_YOUTUBE: z.string().optional(),
    SOCIAL_X: z.string().optional(),
    SOCIAL_LINKEDIN: z.string().optional(),

    /**
     * Where somebody appeals a platform action. Until it is set, the four actions that change
     * what a person can do — suspending an organisation, taking an event down, disabling an
     * account and resetting two-step verification — send **no email at all**, because a notice
     * with nowhere to reply is worse than the dashboard banner they already see (doc 18, Phase 7
     * item 6). It needs a domain first, which doc 16 records.
     */
    SUPPORT_EMAIL: z.email().optional(),

    /**
     * Cloudflare Turnstile, the bot check on the path to a purchase (doc 18, Phase 7 item 2).
     * Both unset — which is the case until the owner has keys — means the check does not exist:
     * the storefront renders no widget and the API requires no token (decision 331). The site key
     * is public and reaches the browser; the secret key never leaves the API.
     */
    TURNSTILE_SITE_KEY: z.string().min(1).optional(),
    TURNSTILE_SECRET_KEY: z.string().min(1).optional(),

    // Optional, so the app runs without a Stripe account. Payouts say they're unavailable until set.
    STRIPE_SECRET_KEY: z.string().min(1).optional(),
    STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
    STRIPE_PUBLISHABLE_KEY: z.string().min(1).optional(),
    // Each deployed event destination has its own secret. `stripe listen` uses one for both.
    STRIPE_ACCOUNT_WEBHOOK_SECRET: z.string().min(1).optional(),

    // The storefront's domain for Apple Pay and Google Pay, registered on each connected account.
    // Defaults to WEB_URL's host. Stripe can't register localhost, so it's skipped there.
    STRIPE_WALLET_DOMAIN: z.string().min(1).optional(),

    // Khalti takes rupees (decision 436). Off until the key is set, and rupees stay unsold until
    // then. The sandbox is the default; production is https://khalti.com/api/v2/.
    KHALTI_SECRET_KEY: z.string().min(1).optional(),
    KHALTI_API_URL: z.url().default('https://dev.khalti.com/api/v2/'),

    // eSewa takes rupees too (decision 437). Off until both are set. The test server is the
    // default; production's form is https://epay.esewa.com.np/api/epay/main/v2/form and its status
    // check https://esewa.com.np/api/epay/transaction/status/.
    ESEWA_PRODUCT_CODE: z.string().min(1).optional(),
    ESEWA_SECRET_KEY: z.string().min(1).optional(),
    ESEWA_FORM_URL: z.url().default('https://rc-epay.esewa.com.np/api/epay/main/v2/form'),
    ESEWA_STATUS_URL: z.url().default('https://rc.esewa.com.np/api/epay/transaction/status/'),

    /**
     * The SMS gateways (decision 454): Sparrow for Nepali mobiles, Twilio for every other country
     * Mela texts. A gateway left unset sends to Mailpit locally and in tests, and its countries
     * are offered no SMS on a deployment. Sparrow's `FROM` is the sender it registered for the
     * account; Twilio's is a Messaging Service (`MG...`), a sender name or a number.
     * `SMS_DAILY_LIMIT` caps the codes Mela sends in a day, so nobody can run up its bill; tickets
     * are bounded by orders and don't count.
     */
    SPARROW_SMS_TOKEN: z.string().min(1).optional(),
    SPARROW_SMS_FROM: z.string().min(1).optional(),
    SPARROW_SMS_URL: z.url().default('https://api.sparrowsms.com/v2/sms/'),
    TWILIO_ACCOUNT_SID: z.string().startsWith('AC').optional(),
    TWILIO_AUTH_TOKEN: z.string().min(1).optional(),
    TWILIO_FROM: z.string().min(1).optional(),
    TWILIO_URL: z.url().default('https://api.twilio.com'),
    SMS_DAILY_LIMIT: z.coerce.number().int().positive().default(2_000),

    /**
     * Push to the apps (decision 1001) goes through Expo's push service, which reaches Apple and
     * Google in one call. Unset, a deployment sends to Expo, and a laptop or a test sends each push
     * to Mailpit as an email, as an SMS is. `EXPO_ACCESS_TOKEN` is needed only once the Expo
     * account turns on enhanced push security.
     */
    PUSH_DELIVERY: z.enum(['expo', 'mailpit']).optional(),
    EXPO_PUSH_URL: z.url().default('https://exp.host/--/api/v2/push/send'),
    EXPO_ACCESS_TOKEN: z.string().min(1).optional(),

    // Each provider is off until its credentials are set. See docs/17-credentials-setup.md.
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    // The client ids Google gave the native apps on iOS, comma-separated (decision 985). Their
    // sign-in tokens name these as their audience; Android's name GOOGLE_CLIENT_ID, the web one.
    GOOGLE_NATIVE_CLIENT_IDS: z.string().optional(),
    // Apple's Services ID, not the App ID. The key is the .p8 file's contents, with `\n` allowed
    // for line breaks so it fits on one line in an environment variable.
    APPLE_CLIENT_ID: z.string().min(1).optional(),
    APPLE_TEAM_ID: z.string().min(1).optional(),
    APPLE_KEY_ID: z.string().min(1).optional(),
    APPLE_PRIVATE_KEY: z.string().min(1).optional(),

    // On unless switched off, so a deployment can't forget either. Local tests run from one
    // address, and local test accounts sign in with a password alone.
    RATE_LIMITS: z.enum(['on', 'off']).default('on'),
    TWO_FACTOR_REQUIRED: z.enum(['on', 'off']).default('on'),

    // Who may tell us a client's address. Empty trusts nobody, which is right with no proxy in
    // front. See `core/http/client-address.ts` and doc 10.
    TRUSTED_PROXIES: z.string().default(''),
    // Shared with the three Next apps, which send it when they proxy `/v1` on. With it, a
    // browser's call is counted by the browser's address and not the Next host's. See
    // `core/http/client-address.ts` and decision 589. Needs `TRUSTED_PROXIES` to be a number.
    EDGE_PROXY_SECRET: z.string().min(32).optional(),

    RELEASE: z.string().default('dev'),

    // Error reporting is off until a DSN is set. `src/instrument.ts` reads these from the
    // environment directly, because it runs before Nest exists; they are here to be documented
    // and validated with everything else.
    SENTRY_DSN: z.url().optional(),
    SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0.1),
  })
  .refine(
    ({ GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET }) => !GOOGLE_CLIENT_ID === !GOOGLE_CLIENT_SECRET,
    {
      path: ['GOOGLE_CLIENT_SECRET'],
      message: 'Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither',
    },
  )
  .refine(({ SPARROW_SMS_TOKEN, SPARROW_SMS_FROM }) => !SPARROW_SMS_TOKEN === !SPARROW_SMS_FROM, {
    path: ['SPARROW_SMS_FROM'],
    message: 'Set both SPARROW_SMS_TOKEN and SPARROW_SMS_FROM, or neither',
  })
  .refine(
    ({ TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM }) =>
      new Set([TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM].map((value) => !value)).size ===
      1,
    {
      path: ['TWILIO_FROM'],
      message:
        'Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM together, or none of them',
    },
  )
  .refine(
    ({ APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY }) =>
      new Set(
        [APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY].map((value) => !value),
      ).size === 1,
    {
      path: ['APPLE_PRIVATE_KEY'],
      message: 'Set all four APPLE_ values, or none',
    },
  )
  .refine(
    ({ NODE_ENV, PUSH_DELIVERY }) => NODE_ENV !== 'production' || PUSH_DELIVERY !== 'mailpit',
    {
      path: ['PUSH_DELIVERY'],
      message: 'Production must send real pushes: leave PUSH_DELIVERY unset, or set it to expo',
    },
  )
  .refine(({ NODE_ENV, RESEND_API_KEY }) => NODE_ENV !== 'production' || Boolean(RESEND_API_KEY), {
    path: ['RESEND_API_KEY'],
    message: 'Production must send real email: set RESEND_API_KEY, or buyers get no tickets',
  })
  // Both default to `on`, so forgetting them is safe — but `.env.example` ships both `off` for
  // local work, and a deployment made by copying it would start with no sign-in limits and no
  // two-step verification for owners, admins and finance. Refusing the boot is the only way
  // that gets noticed, because nothing about a running API looks wrong.
  .refine(({ NODE_ENV, RATE_LIMITS }) => NODE_ENV !== 'production' || RATE_LIMITS === 'on', {
    path: ['RATE_LIMITS'],
    message: 'Production cannot run with rate limits off: leave RATE_LIMITS unset',
  })
  .refine(
    ({ NODE_ENV, TWO_FACTOR_REQUIRED }) =>
      NODE_ENV !== 'production' || TWO_FACTOR_REQUIRED === 'on',
    {
      path: ['TWO_FACTOR_REQUIRED'],
      message:
        'Production cannot run without two-step verification: leave TWO_FACTOR_REQUIRED unset',
    },
  )
  .refine(
    ({ NODE_ENV, STRIPE_SECRET_KEY }) =>
      NODE_ENV === 'production' || !STRIPE_SECRET_KEY || /^(sk|rk)_test_/.test(STRIPE_SECRET_KEY),
    {
      path: ['STRIPE_SECRET_KEY'],
      message: 'Only a Stripe test key can be used outside production',
    },
  )
  /**
   * The sender has a default, `hello@mela.local`, and that is the problem. The two switches above
   * default to the strict side, so forgetting them is safe; forgetting this one is not. A
   * deployment that never sets it boots, answers `/health/ready`, and then fails at Resend on
   * every ticket, confirmation and refund email — the failure as far from its cause as it gets.
   *
   * `.local`, `.localhost`, `.test` and `.invalid` are reserved by RFC 2606 and RFC 6762 and can
   * never carry mail, so refusing them names a certainty rather than guessing at deliverability.
   * Whether a real domain is *verified* is Resend's to answer, not ours.
   */
  .refine(
    ({ NODE_ENV, EMAIL_FROM }) =>
      NODE_ENV !== 'production' || !/\.(local|localhost|test|invalid)>?$/i.test(EMAIL_FROM.trim()),
    {
      path: ['EMAIL_FROM'],
      message:
        'Production cannot send from a reserved domain: set EMAIL_FROM to an address Resend will deliver',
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
