# Putting demo data on the deployed site

**You are here if:** the product has not launched, and the deployed database (Neon, behind
`melatickets.com`) should be emptied and filled with the same realistic data `pnpm db:seed` gives a
laptop, for a demo or for QA. Decision 612.

**Never after launch.** This deletes every row in the live database, including real orders. Once
anyone real has bought a ticket, this runbook is closed: ask for a staging environment instead
(doc 10).

## What it does, and why each part

1. **Backs up.** A Neon branch copies the live database as it is (instant, copy-on-write), and the
   runner copies whatever R2 holds to a local folder before the seed empties both buckets.
2. **Empties every table but `_prisma_migrations`,** in one transaction, and puts back the 15 cities
   and BS 2083's 41 saait dates, the only rows migrations insert as data
   (`20261112170000_discovery`, `20261117181345_saait_dates`); the seed's palace reads the saait
   dates. Dropping the schema
   instead would take `pg_trgm`, `btree_gist` and Neon's own `pg_session_jwt` with it, because they
   live in `public`. The four append-only tables (`audit_log`, `invoice`, `ledger_entry`,
   `platform_audit_entry`) refuse `TRUNCATE`; their `*_no_truncate` guards come off inside the
   transaction and are back on before it commits, and the script counts them to prove it.
3. **Runs the repository's own `seed()`** from `apps/api/dist`, against Neon and R2. It calls
   `seed/run.js` directly, so `assertLocalDevelopment` in `seed.ts` stays as strict as it is: the
   command `pnpm db:seed` still refuses anything but a laptop.
4. **Gives every password account `DEMO_PASSWORD`** from `.env.deploy`, instead of the seed's
   `Admin@123`, which is in this repository. The seeded admin is a platform admin.
5. **Moves every `@mela.com` to `@melatickets.com`**, in one transaction, the `*_no_changes` guards
   off and back on the same way. Someone else owns `mela.com` and it is for sale: whoever buys it
   could reset these passwords. `melatickets.com` is ours, and its mail goes through Cloudflare
   Email Routing.

## Before you start

- `.env.deploy` holds the Neon URLs, the R2 keys and `BETTER_AUTH_SECRET` (the seed seals a bank
  account number with it, so it must be the deployment's: compare by hash against Railway's
  variables, which its API lets you read). Add `DEMO_PASSWORD` if it is not there: a long
  passphrase, never committed.
- `pnpm build` has run since the last change to `apps/api` or `packages/db`, so `dist` is the code
  that is deployed, and `_prisma_migrations` on Neon ends with the newest migration in the
  repository. If not, deploy first.
- Write the three files below into a scratch folder outside the repository. Each takes its
  settings from the environment, so run them with `.env.deploy` loaded:
  `( set -a; source .env.deploy; set +a; <command> )` from the repository root.

## Steps

1. **Branch.** `pnpm ops neonctl branches create --name before-demo-seed-<date> --parent production
   --no-compute`, then `pnpm ops neonctl branches list` until it says `ready`. No compute is needed
   until you want to read it.
2. **Empty.** `psql "$DIRECT_DATABASE_URL" -X -f wipe.sql`. It ends with `users|0`,
   `cities|15`, `saait dates|41` and `guards enabled|12 of 12`; anything else and it rolled back.
3. **Seed.** `node seed-deployed.mjs <backup folder>`, with a folder you keep rather than a
   temporary one. It took 136 seconds on 13 November, every statement crossing the network to
   London. It prints the R2 objects it backed up and ends with
   `admin verifies with DEMO_PASSWORD: true` and `old password still works: false`.
4. **Rename.** `psql "$DIRECT_DATABASE_URL" -X -f rename-staff.sql`. It lists each column it
   changed and ends with `guards enabled|12 of 12` and the six staff addresses. Last run on 18
   November 2026, for P1's release: 17 bookings at Utsav, backup branch
   `before-demo-seed-2026-11-18`.
5. **Look.** `https://melatickets.com` lists the seeded events with their artwork, and
   `https://app.melatickets.com` signs in as `admin@melatickets.com`.
6. **Tell the owner** that their own accounts went with it: Google sign-in makes a new, empty user,
   and a platform role has to be granted again (`node dist/grant-platform-role.js` in the API
   image, or the runner pattern above with `.env.deploy`).

If any step fails part way, start again from step 2: the wipe is the same whatever state the seed
left.

## What stays different from a laptop

- **Redis is not emptied.** It is `redis.railway.internal`, unreachable from outside Railway.
  Delayed jobs for deleted rows find nothing and end; the schedulers stay as they are, which is
  what keeps the sweepers running.
- **Paid checkout does not work on the seeded organisations.** Their Stripe accounts are stand-ins
  (`acct_seeded_*`), and the worker logs a warning for each one it cannot refresh. To try a real
  payment, make a new organisation and connect Stripe in test mode.
- **No SMS goes out.** The deployment has no SMS provider, so the seeded number is never texted.

## The files

`wipe.sql`:

```sql
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '30s';
ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_truncate;
ALTER TABLE invoice DISABLE TRIGGER invoice_no_truncate;
ALTER TABLE ledger_entry DISABLE TRIGGER ledger_entry_no_truncate;
ALTER TABLE platform_audit_entry DISABLE TRIGGER platform_audit_no_truncate;
DO $$
DECLARE tables text;
BEGIN
  SELECT string_agg(format('%I.%I', schemaname, tablename), ', ') INTO tables
    FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations';
  EXECUTE 'TRUNCATE ' || tables || ' RESTART IDENTITY CASCADE';
END
$$;
ALTER TABLE audit_log ENABLE TRIGGER audit_log_no_truncate;
ALTER TABLE invoice ENABLE TRIGGER invoice_no_truncate;
ALTER TABLE ledger_entry ENABLE TRIGGER ledger_entry_no_truncate;
ALTER TABLE platform_audit_entry ENABLE TRIGGER platform_audit_no_truncate;
-- Paste the INSERT INTO "city" statement from 20261112170000_discovery/migration.sql and the
-- INSERT INTO "saait_date" statement from 20261117181345_saait_dates/migration.sql here.
SELECT 'cities', count(*) FROM city;
SELECT 'saait dates', count(*) FROM saait_date;
SELECT 'users', count(*) FROM "user";
SELECT 'guards enabled', count(*) FILTER (WHERE t.tgenabled = 'O') || ' of ' || count(*)
  FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND NOT t.tgisinternal;
COMMIT;
```

`seed-deployed.mjs` (set `api` to the repository's `apps/api/`, and the host check to the
production endpoint's id):

```js
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const api = '/path/to/TicketPulse/apps/api/';
const require = createRequire(api + 'package.json');
const load = (spec) => import(pathToFileURL(require.resolve(spec)).href);
const dist = (path) => import(pathToFileURL(api + 'dist/' + path).href);

const { PrismaClient, createDatabaseAdapter } = await load('@mela/db');
const s3 = await load('@aws-sdk/client-s3');
const { seed } = await dist('seed/run.js');
const { hashPassword, verifyPassword } = await dist('modules/identity/infrastructure/password.js');
const { createStorageClient } = await dist('modules/media/infrastructure/object-storage.js');

const url = new URL(process.env.DIRECT_DATABASE_URL ?? '');
if (!url.hostname.startsWith('<production endpoint id>') || !process.env.DEMO_PASSWORD) {
  throw new Error('Expected the deployed Neon database and DEMO_PASSWORD from .env.deploy');
}

const backup = process.argv[2];
const storage = createStorageClient({
  endpoint: process.env.STORAGE_ENDPOINT,
  region: process.env.STORAGE_REGION,
  accessKeyId: process.env.STORAGE_ACCESS_KEY_ID,
  secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY,
});
for (const Bucket of [process.env.STORAGE_UPLOADS_BUCKET, process.env.STORAGE_PUBLIC_BUCKET]) {
  const page = await storage.send(new s3.ListObjectsV2Command({ Bucket }));
  for (const { Key } of page.Contents ?? []) {
    const object = await storage.send(new s3.GetObjectCommand({ Bucket, Key }));
    const file = `${backup}/${Bucket}/${Key}`;
    mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true });
    writeFileSync(file, await object.Body.transformToByteArray());
    console.log('Backed up', `${Bucket}/${Key}`);
  }
}

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(url.toString()) });
await seed(prisma, true); // true empties both buckets first, as pnpm db:reset does

const hash = await hashPassword(process.env.DEMO_PASSWORD);
const accounts = await prisma.account.updateMany({
  where: { providerId: 'credential' },
  data: { password: hash },
});
console.log(`Set DEMO_PASSWORD on ${String(accounts.count)} password accounts`);

const sample = await prisma.account.findFirstOrThrow({
  where: { providerId: 'credential', user: { email: 'admin@mela.com' } },
});
const verify = (password) => verifyPassword({ hash: sample.password, password });
console.log('admin verifies with DEMO_PASSWORD:', await verify(process.env.DEMO_PASSWORD));
console.log('old password still works:', await verify('Admin@123'));
await prisma.$disconnect();
```

`rename-staff.sql`:

```sql
\set ON_ERROR_STOP on
BEGIN;
ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_changes;
ALTER TABLE invoice DISABLE TRIGGER invoice_no_changes;
ALTER TABLE ledger_entry DISABLE TRIGGER ledger_entry_no_changes;
ALTER TABLE platform_audit_entry DISABLE TRIGGER platform_audit_no_changes;
ALTER TABLE receipt DISABLE TRIGGER receipt_no_changes;
ALTER TABLE booking_payment DISABLE TRIGGER booking_payment_forward_only;
DO $$
DECLARE col record; changed bigint;
BEGIN
  FOR col IN
    SELECT table_name, column_name, data_type FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'
       AND data_type IN ('text', 'character varying', 'jsonb')
  LOOP
    IF col.data_type = 'jsonb' THEN
      EXECUTE format('UPDATE %I SET %I = replace(%I::text, ''@mela.com'', ''@melatickets.com'')::jsonb WHERE %I::text LIKE ''%%@mela.com%%''',
        col.table_name, col.column_name, col.column_name, col.column_name);
    ELSE
      EXECUTE format('UPDATE %I SET %I = replace(%I, ''@mela.com'', ''@melatickets.com'') WHERE %I LIKE ''%%@mela.com%%''',
        col.table_name, col.column_name, col.column_name, col.column_name);
    END IF;
    GET DIAGNOSTICS changed = ROW_COUNT;
    IF changed > 0 THEN
      RAISE NOTICE '% rows in %.%', changed, col.table_name, col.column_name;
    END IF;
  END LOOP;
END
$$;
ALTER TABLE audit_log ENABLE TRIGGER audit_log_no_changes;
ALTER TABLE invoice ENABLE TRIGGER invoice_no_changes;
ALTER TABLE ledger_entry ENABLE TRIGGER ledger_entry_no_changes;
ALTER TABLE platform_audit_entry ENABLE TRIGGER platform_audit_no_changes;
ALTER TABLE receipt ENABLE TRIGGER receipt_no_changes;
ALTER TABLE booking_payment ENABLE TRIGGER booking_payment_forward_only;
SELECT 'guards enabled', count(*) FILTER (WHERE t.tgenabled = 'O') || ' of ' || count(*)
  FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND NOT t.tgisinternal;
SELECT 'staff', string_agg(email, ', ' ORDER BY email) FROM "user" WHERE email LIKE '%@melatickets.com';
COMMIT;
```
