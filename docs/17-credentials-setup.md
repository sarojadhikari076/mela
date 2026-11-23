# 17. Credentials Setup

How to get every outside key Mela needs, where it goes, and how to check it worked. Written for someone who has never set these up before. Each section says what you get, why, the steps, and how to test.

## How secrets work here

- **`.env` holds real values, and only on your machine.** Git ignores it. `.env.example` lists every setting with no real values, and is committed. Never paste a real secret into `.env.example`, a doc, a commit message or a screenshot.
- **The API reads `.env` once, when it starts.** After changing it, stop `pnpm dev` and start it again.
- **Bad settings stop the API at boot,** with a message naming the setting. For example, setting `GOOGLE_CLIENT_ID` without `GOOGLE_CLIENT_SECRET` fails straight away, rather than failing at a buyer's sign-in.
- **A client ID is public, and a secret isn't.** Google's client ID and Apple's Services ID appear in the browser's address bar during sign-in, so they're safe to see. The Google client secret, Apple's `.p8` key and every Stripe `sk_` key are passwords. Treat them like one.
- **Test and live are separate.** Every provider here has a test or development mode, and local machines only ever use it. The API refuses a live Stripe key outside production.
- **At the release gate,** these values move into the hosting provider's secret settings (doc 10), with new production credentials, not the local ones.

If you'd rather not paste a secret into a chat with Claude, put it in `.env` yourself and say it's done. Claude only needs to know it's there.

## Two-step verification

**Nothing to set up.** It uses an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator, 1Password or Authy. No outside service is involved, and no codes are sent by email or text.

**How it works.** When you turn it on, the API makes a secret, shows it as a QR code, and your app stores it. Every 30 seconds, your app and the API each work out a 6-digit code from that secret and the time, so they agree without talking to each other. The secret and the backup codes are stored encrypted with `BETTER_AUTH_SECRET`. Ten wrong codes lock the account for 15 minutes.

**`TWO_FACTOR_REQUIRED`.** Doc 09 requires it for owners, admins and finance. It's on unless set to `off`. Local `.env` files set it to `off`, so the seeded accounts sign in with a password alone. To see the rule working, set it to `on` and restart `pnpm dev`: signing in as `admin@mela.com` goes straight to Security, and nothing else opens until 2FA is set up. Set it back to `off` afterwards, or turn 2FA off again on Security, because the browser tests sign in as admin with a password.

**Accounts that only use Google or Apple** aren't asked for a code, because Google or Apple has already checked who it is. Doc 14, decision 249.

## Sign in with Google

**What you get:** a client ID and a client secret. **Cost:** free. **Works on localhost:** yes.

1. Go to https://console.cloud.google.com and sign in with your Google account.
2. At the top, open the project picker and choose **New project**. Name it `Mela`, then select it.
3. Open the menu, then **Google Auth Platform**. If it asks you to get started, fill in:
   - **App name:** Mela
   - **User support email:** your email
   - **Audience:** External
   - **Contact email:** your email
4. Under **Audience**, leave it in **Testing**, and add your own Gmail address under **Test users**. Only test users can sign in while it's in testing, which is what you want for now.
5. Under **Data access**, nothing needs adding. Mela only asks for `openid`, `email` and `profile`, which need no review by Google.
6. Under **Clients**, choose **Create client**:
   - **Application type:** Web application
   - **Name:** Mela local
   - **Authorised JavaScript origins:** `http://localhost:3001`
   - **Authorised redirect URIs:** `http://localhost:4000/v1/auth/callback/google`
7. Choose **Create**. Copy the **Client ID** and **Client secret**. Google only shows the secret in full now, so copy it before closing.
8. Add both to `.env`:

   ```
   GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   ```

9. Restart `pnpm dev`.

**The redirect URI is the API's address, not the dashboard's.** Google sends the browser back to the API, which checks the answer, creates the session, then sends the browser on to the dashboard. If Google says `redirect_uri_mismatch`, the URI in step 6 doesn't exactly match, down to `http` and the port.

**Test it.**

1. Open http://localhost:3001/sign-in. **Continue with Google** appears above the email form.
2. Choose it, pick your test user, and you land on "Create your organisation" as a new person.
3. Sign out. Sign up with a password using the same Gmail address: it says the account exists. Sign in with Google instead.
4. Make a password account with a different address, sign in, and open **Security** from the account menu. **Connected accounts** lists Google. **Connect** only works with a Google account whose email matches.

**For the native apps** (decision 985): in the same Google Cloud project, create an **iOS** client for each app, with the bundle id `com.melatickets.business` or `com.melatickets.app`, and an **Android** client for each, with the package name and the signing certificate's SHA-1 that EAS shows. List the iOS client ids, comma-separated, in `GOOGLE_NATIVE_CLIENT_IDS` on the API; Android's tokens name the web client, `GOOGLE_CLIENT_ID`, which the apps pass as their `webClientId`. Native sign-in is proved on a phone, in Phase M.

**At the release gate:** create a second client, `Mela production`, with `https://app.<domain>` as the origin and `https://api.<domain>/v1/auth/callback/google` as the redirect URI. Then choose **Publish app** under **Audience**, so anyone can sign in. Google asks for a privacy policy and terms link on **Branding** first.

## Sign in with Apple

**What you get:** a Services ID, a Team ID, a Key ID and a `.p8` private key. **Cost:** the Apple Developer Program, 99 USD a year. **Works on localhost:** no. Apple only sends people back to an HTTPS address on a domain you've registered with it, so this is tested on staging.

1. Join the Apple Developer Program at https://developer.apple.com/programs/ with your Apple ID. It can take a day or two to be approved.
2. Your **Team ID** is at the top right of https://developer.apple.com/account, under your name. It's 10 characters.
3. Go to **Certificates, Identifiers & Profiles**, then **Identifiers**, then **+**:
   - Choose **App IDs**, then **App**.
   - **Description:** Mela. **Bundle ID:** explicit, `com.mela.app` or your own reverse domain.
   - Tick **Sign in with Apple** under Capabilities. Continue and register.
4. **Identifiers**, then **+** again:
   - Choose **Services IDs**. **Description:** Mela web sign-in. **Identifier:** `com.mela.signin`. This identifier is your `APPLE_CLIENT_ID`.
   - Register it, open it, tick **Sign in with Apple**, and choose **Configure**:
     - **Primary App ID:** the one from step 3.
     - **Domains and Subdomains:** your API's domain, such as `api.staging.mela.co.uk`. No `https://`.
     - **Return URLs:** `https://api.staging.mela.co.uk/v1/auth/callback/apple`
   - Save, then Continue and Save.
5. **Keys**, then **+**:
   - **Key name:** Mela sign in. Tick **Sign in with Apple**, choose **Configure**, and pick the App ID from step 3.
   - Register, then **Download**. You get a file named `AuthKey_XXXXXXXXXX.p8`. **Apple lets you download it only once**, so keep it in a password manager. The 10 characters in its name are your **Key ID**.
6. Add all four to the environment. The key has line breaks, which an environment variable can carry as `\n`:

   ```
   APPLE_CLIENT_ID=com.mela.signin
   APPLE_TEAM_ID=ABCDE12345
   APPLE_KEY_ID=XXXXXXXXXX
   APPLE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nMIGT...\n-----END PRIVATE KEY-----
   ```

   To turn the file into one line: `awk 'NF {printf "%s\\n", $0}' AuthKey_XXXXXXXXXX.p8`

7. Restart the API.

**Why there are four values.** Google gives a fixed secret. Apple instead has the API sign a short token with your `.p8` key each time it starts, naming your team and Services ID, and that token acts as the secret. Apple accepts one for up to six months, so the API makes one lasting 180 days, and **the API must restart at least every 180 days**. Every deploy restarts it. Doc 16 has the risk.

**What's different about Apple.** People can choose **Hide My Email**, so the address you see is a random `@privaterelay.appleid.com` one that forwards to them. Apple sends the person's name only the first time they sign in, and Mela uses the start of the email if it never arrives.

**Test it, on staging.** **Continue with Apple** appears on sign-in. It opens Apple's page, and returns signed in.

## Apple Pay and Google Pay

**What you get:** nothing to copy. **Cost:** free, with Stripe's usual card fees. **Works on localhost:** no. Both need HTTPS and a domain registered with Stripe.

Mela charges on each organiser's own Stripe account (doc 14, decision 008), so Stripe shows the wallet buttons only on a domain registered on that organiser's account, not just ours. **The API does this for you.** When an organiser's account can take payments, the next account refresh, from the webhook or the hourly run, registers the storefront's domain on it and saves it in `payment_account.wallet_domain`. If Stripe refuses, it logs a warning and tries again the next hour.

The domain is `WEB_URL`'s host. Set `STRIPE_WALLET_DOMAIN` only when the storefront is served from somewhere else. Locally, `localhost` is skipped, because Stripe can't reach it to check.

1. In the Stripe Dashboard, in test mode, open **Settings**, then **Payment methods**. Check **Apple Pay** and **Google Pay** are on. Apple Pay is on by default.
2. Under **Connect**, then **Payment methods**, check both are on for connected accounts too. Organisers with their own Stripe dashboard can turn them off for themselves.
3. You don't need an Apple merchant ID, because Stripe registers the domain with Apple. If the organiser's **Payment method domains** page shows Apple Pay as inactive, Stripe wants its domain association file: download it from that page, save it as `apps/web/public/.well-known/apple-developer-merchantid-domain-association`, and deploy. The hourly refresh asks Stripe to check again by itself.

**Test it, on staging.**

1. Pay for a ticket on the staging storefront in Chrome, signed in to a Google account with a card saved. **Google Pay** appears above the card form. In test mode, Stripe swaps the real card for a test one, so nothing is charged.
2. On an iPhone or a Mac with a card in Wallet, use Safari. **Apple Pay** appears. In test mode it isn't charged either.
3. In the Stripe Dashboard, open the organiser's connected account, then **Settings**, then **Payment method domains**. The storefront's domain is listed, with Apple Pay and Google Pay active.

If the buttons don't appear, the device has no wallet, the page isn't on HTTPS, or the domain isn't active on that organiser's account. Stripe's page at https://docs.stripe.com/testing/wallets lists what each wallet needs.

## Stripe test keys

Already set up. `docs/STATUS.md` and `.env.example` describe them, and `pnpm stripe:listen` forwards webhooks.

## Khalti sandbox key

Rupee tickets are paid through Khalti (doc 14, decision 436). Without a key they stay unsold, so
everything else works without one. **What you get:** a test secret key. **Cost:** free. **Works on
localhost:** yes; Khalti sends the buyer back to `WEB_URL`.

1. Sign up as a merchant at https://test-admin.khalti.com/#/join/merchant. The sandbox's login
   code is always `987654`.
2. Open **Keys** and copy the **test secret key**.
3. Put it in `.env` as `KHALTI_SECRET_KEY`. Leave `KHALTI_API_URL` unset: it defaults to the
   sandbox, `https://dev.khalti.com/api/v2/`.
4. Restart `pnpm dev`. A paid rupee event can now be published, and its checkout sends you to
   Khalti.
5. To pay, use test Khalti ID `9800000000` (to `9800000005`), MPIN `1111` and OTP `987654`.

**Going live** needs Khalti's merchant agreement and the Nepali lawyer's view on Mela collecting
(decision 427, doc 12's ground work). Then the live secret key goes into the deployment's secrets,
with `KHALTI_API_URL=https://khalti.com/api/v2/`.

## eSewa test merchant

Rupee tickets can also be paid through eSewa (doc 14, decision 437). eSewa publishes one test
merchant for everyone, so there is nothing to sign up for. **Cost:** free. **Works on localhost:**
yes; eSewa sends the buyer back to `WEB_URL`.

1. Put these two in `.env` (`.env.example` has them, commented out):
   `ESEWA_PRODUCT_CODE=EPAYTEST` and `ESEWA_SECRET_KEY=8gBm/:&EnhH.1/q`. Leave `ESEWA_FORM_URL`
   and `ESEWA_STATUS_URL` unset: they default to eSewa's test server.
2. Restart `pnpm dev`. A rupee checkout now offers **Pay with eSewa**, beside Khalti if Khalti
   has a key too.
3. To pay, use test eSewa ID `9806800001` (to `9806800005`), password `Nepal@123` and token
   `123456`.
4. Set `SUPPORT_EMAIL` as well if you want to see the email asking support to refund a late eSewa
   payment by hand; locally it lands in Mailpit.

**Going live** needs eSewa's merchant agreement, which gives Mela its own product code and secret
key, and the Nepali lawyer's view on Mela collecting (decision 427). Then both go into the
deployment's secrets, with `ESEWA_FORM_URL=https://epay.esewa.com.np/api/epay/main/v2/form` and
`ESEWA_STATUS_URL=https://esewa.com.np/api/epay/transaction/status/`, and `SUPPORT_EMAIL` must be
set, or money owed back is only logged.

## SMS: Sparrow for Nepal, Twilio for the rest

Tickets and codes go by SMS to mobiles in the countries Mela texts (doc 14, decisions 448, 453
and 454): Nepal through Sparrow SMS, and the UK, Ireland, the US, Canada, Australia and New
Zealand through Twilio. The buyer pays a fee per order for it. **You need neither to build or test
locally:** a gateway left unset sends its countries' SMS to Mailpit at http://localhost:8025, as an
email to `<number>@sms.localhost` (`9779812345678@sms.localhost`). A deployment without a
gateway's credentials doesn't offer SMS to that gateway's countries.

### Sparrow SMS

**Cost:** about NPR 1 to 1.5 an SMS, prepaid credits. **Works on localhost:** yes, but it texts
real phones.

1. Create an account at sparrowsms.com and buy a few credits, or ask whether test credits come
   with it.
2. Ask Sparrow three things, in writing: whether the token works **without a list of IP
   addresses** (its API answers `1001 Invalid IP Address` otherwise, and Railway's outbound
   address isn't fixed on the current plan); the price per SMS, which bears on the buyer's fee in
   `packages/pricing/src/messages.ts`; and what a `MELA` sender ID needs (the Nepal company's
   papers, by vendor accounts).
3. Put the token from Sparrow's dashboard in `.env` as `SPARROW_SMS_TOKEN`, and the sender it gave
   you as `SPARROW_SMS_FROM`. Both or neither: the API refuses to start with one.
4. Restart `pnpm dev`. Nepali numbers now get real texts, recorded in the `message` table.

### Twilio

**Cost:** pay as you go, from under 1 US cent a text in the US to about 5 in the UK, plus a
monthly number where a country needs one. **Works on localhost:** yes; its test credentials send
nothing.

1. Create an account at twilio.com. The Console's **Account Info** shows the Account SID (`AC…`)
   and the Auth Token.
2. Under **Messaging → Services**, make a Messaging Service and add a sender to it: an
   alphanumeric sender such as `Mela` for the UK and Ireland, which needs no number; a number for
   the US and Canada, which carriers require to be registered (toll-free verification, or A2P
   10DLC); and check Australia's and New Zealand's rules for sender names before relying on one.
   The service's SID starts `MG`.
3. Under **Messaging → Settings → Geo permissions**, allow only the six countries above, so a
   mistake elsewhere can't text the world.
4. Put the three values in `.env`: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM`
   (the `MG…` service, or a sender name or number). All three or none: the API refuses to start
   with some.
5. Restart `pnpm dev`. To try it without sending, use the **test credentials** from the Console
   instead: they accept `+15005550006` as `TWILIO_FROM` and refuse its other magic numbers with the
   codes Mela reads (`21211`, `21612`, `21614`, `21610`, `21408`).

`SMS_DAILY_LIMIT` caps the codes Mela sends in a day across both gateways (2,000 unless set).
Past it, a code is refused with `SMS_UNAVAILABLE` and Sentry hears of it once.

## Push to the apps: Expo

**Cost:** free. **Works on localhost:** the API sends each push to Mailpit unless told otherwise,
and a development build of an app can't be given a token until its EAS project exists (decision
1001).

1. Make an Expo account at expo.dev (doc 12's M0) and, from `apps/business`, run
   `pnpm exec eas init` to create the project. Put its id in the app's environment as
   `EAS_PROJECT_ID` (it reaches `extra.eas.projectId` in `app.config.ts`) and rebuild the app.
2. For Android, add a Firebase project's service-account key to the Expo project under
   **Credentials → Android → FCM V1**; iOS's push key is made by EAS Build when it asks.
3. To send real pushes from a laptop, set `PUSH_DELIVERY=expo` in `.env`; a deployment sends to
   Expo without it.
4. Only if the Expo project turns on **enhanced push security**, make an access token under
   **Account settings → Access tokens** and set it as `EXPO_ACCESS_TOKEN` on the API and worker.

## Links into Mela Business

**Cost:** free, once the developer accounts exist (M0). **Works on localhost:** no: Apple and
Google fetch the files from `app.melatickets.com` itself (decision 1002).

1. **Apple's Team ID:** developer.apple.com → **Membership details** → Team ID, ten letters and
   digits. It is the `APPLE_TEAM_ID` Sign in with Apple already uses.
2. **Android's certificate:** Play Console → the app → **Test and release → App integrity → App
   signing** → the app signing key's **SHA-256 certificate fingerprint**. Add the upload key's
   too while testing builds signed by it, comma-separated.
3. Set `APPLE_TEAM_ID` in the app's EAS build environment too: a build without it doesn't claim
   the domain, as Xcode can't sign the entitlement without a team.
4. Set both on the dashboard's Vercel project:
   `pnpm ops vercel env add APPLE_TEAM_ID production --cwd apps/dashboard` and
   `pnpm ops vercel env add ANDROID_CERT_FINGERPRINTS production --cwd apps/dashboard`, then
   `pnpm release dashboard`.
5. Check `https://app.melatickets.com/.well-known/apple-app-site-association` and
   `/.well-known/assetlinks.json` answer JSON, and Google's
   [statement list tester](https://developers.google.com/digital-asset-links/tools/generator).

## Links into Mela

The same as Mela Business's above, for the buyers' app and the storefront (decision 1040): links
to an event, an order, a listing or an organiser's, artist's, venue's or city's page open in Mela.

1. Mela's own Play app signing certificate: the same page as step 2 above, for the Mela app. Each
   app has its own key.
2. Set `APPLE_TEAM_ID` in Mela's EAS build environment, so its build claims `melatickets.com`.
3. Set both on the **storefront's** Vercel project, with Mela's fingerprints:
   `pnpm ops vercel env add APPLE_TEAM_ID production --cwd apps/web` and
   `pnpm ops vercel env add ANDROID_CERT_FINGERPRINTS production --cwd apps/web`, then
   `pnpm release web`.
4. Check `https://melatickets.com/.well-known/apple-app-site-association` and
   `/.well-known/assetlinks.json` answer JSON.

## Deploying: what Claude needs from you

`runbooks/first-deployment.md` is the deployment itself, and assumes the accounts below exist.

**Stage 1 needs no domain, on purpose.** Resend delivers only to the account's own address until a
sending domain is verified (doc 10), so the whole stack can be stood up and proved on the vendors'
own addresses.

**Stage 2 is the domain, and decision 388 settled which:** `melatickets.com`, with
`melatickets.co.uk` beside it, at Cloudflare Registrar. `runbooks/domain-setup.md` is that job start
to finish. Buying it does **not** wait on doc 16's trademark question — a registration is not use of
the name in public, and £10 a year holds the name while the solicitor answers — but *using* the name
publicly still does.

### Stage 1: the stack, on vendor addresses

Make each account, then put its token in **`.env.deploy`** at the repository root. Git ignores
`.env.*`, so it stays on your machine, and the rule above still holds: Claude only needs to be told
it is there.

| Account | What to make | What Claude needs from it |
|---|---|---|
| Neon | A project on PostgreSQL 18 if it is offered, 17 if not | `NEON_API_KEY`, and which version you got — doc 16 asks for that |
| Railway | A workspace on a paid plan: a container that stays up is not free | `RAILWAY_TOKEN`, a project token, and `RAILWAY_API_TOKEN` |
| Cloudflare | R2 turned on, and an **R2 API token** with Admin Read & Write | `CLOUDFLARE_ACCOUNT_ID`, and that token's Access Key ID and Secret Access Key — which are `STORAGE_ACCESS_KEY_ID` and `STORAGE_SECRET_ACCESS_KEY` |
| Vercel | A **Pro** team, because commercial use needs a paid plan (doc 10) | `VERCEL_TOKEN` |
| Resend | An account. The domain comes in stage 2 | `RESEND_API_KEY` |
| Sentry | An organisation **and the project** — an organisation token cannot create one, by Sentry's design | `SENTRY_DSN`, from the project's own settings |
| Stripe | **Test mode only.** Finish Connect onboarding once, for one organisation, so paid checkout can be run for the first time (doc 20) | Nothing to paste. Say when it exists |

#### Where each key is

Every link below was checked. Each page asks you to sign in first.

- **Neon** — [console.neon.tech/app/settings/api-keys](https://console.neon.tech/app/settings/api-keys), Create new API key → `NEON_API_KEY`
- **Railway** — two tokens, because its CLI tells them apart (doc 10, decision 613):
  - **A project token, for the CLI** → `RAILWAY_TOKEN`. Open the `mela` project → **Settings → Tokens**, choose the **production** environment, and create it. It can deploy, redeploy, read logs and set variables in that environment and nothing else. In `.env.deploy` since 13 November 2026, and its writes proved that day
  - **The workspace token** from [railway.com/account/tokens](https://railway.com/account/tokens) → `RAILWAY_API_TOKEN` (it was `RAILWAY_TOKEN` until 13 November 2026). The API answers it for reads, but the CLI refuses it for everything, `railway whoami` included. `railway.app` redirects here now
- **Cloudflare, the S3 keys** — R2 → **Manage R2 API Tokens** → Create API token, **Admin Read & Write** (it has to create buckets, not just use them). The Access Key ID and Secret Access Key are shown **once**: they are `STORAGE_ACCESS_KEY_ID` and `STORAGE_SECRET_ACCESS_KEY`
- **Cloudflare, the account ID** — on R2's overview, and in the dashboard's own address bar → `CLOUDFLARE_ACCOUNT_ID`. `STORAGE_ENDPOINT` and `STORAGE_REGION` come from it, so there is nothing else to find
- **Cloudflare, an ordinary API token** — the **account** token "Mela domain", under **Manage account → Account API tokens** (not My Profile) → `CLOUDFLARE_API_TOKEN`, which `wrangler` and the DNS calls use. Since 13 November 2026 it holds two policies: the whole account, with **Workers R2 Storage: Edit** and **Email Routing Addresses: Edit**; and `melatickets.com`, with **Zone: Read**, **DNS: Edit**, **Email Routing Rules: Edit** and **Zone Settings: Edit**. Editing a token keeps its value, so `.env.deploy` did not change. When `melatickets.co.uk` is bought, add it to the zone policy
- **Vercel** — [vercel.com/account/settings/tokens](https://vercel.com/account/settings/tokens), scoped to the Pro team → `VERCEL_TOKEN`
- **Resend** — [resend.com/api-keys](https://resend.com/api-keys), Create API key with **Full access** → `RESEND_API_KEY`
- **Sentry** — make the project in the dashboard yourself, then **Settings → Projects → your project → Client Keys (DSN)** → `SENTRY_DSN`. Keep the `sntrys_` organisation token, now `SENTRY_CI_TOKEN`: it is the right thing for uploading source maps from CI later, and it **cannot** create a project — Sentry's docs send that job to an internal integration, which is broader access than this needs. Its scope is `org:ci` only, so it cannot read issues either. For `pnpm ops sentry` (doc 10), make a **personal token**: your avatar → **User Settings → Personal Tokens** → Create, with **Organization: Read**, **Project: Read** and **Issue & Event: Read** (Read & Write if Claude should resolve issues) → `SENTRY_AUTH_TOKEN`, in `.env.deploy` since 13 November 2026. The organisation is `mela-ks`, in the EU region, set as `SENTRY_ORG`
- **Stripe, for `pnpm ops stripe`** — nothing to make. `STRIPE_API_KEY` in `.env.deploy` is the same test-mode secret key as `.env` and the deployment. When live mode comes, a **restricted** live key belongs here, not the full one
- **Stripe** — [dashboard.stripe.com/test/apikeys](https://dashboard.stripe.com/test/apikeys), in **test mode**. Nothing to paste: `.env` already holds test keys. What is missing is the Connect onboarding above

Claude generates `BETTER_AUTH_SECRET` and `TICKET_SIGNING_SECRET` itself and writes them straight
into the host's secrets. **Put `TICKET_SIGNING_SECRET` in your password manager as well:** lose it
and every ticket ever issued stops verifying.

About £45-60 a month once all of it runs (doc 10). Billing is yours, on each vendor's own pages —
Claude is never given a card.

### Stage 2: what waits on you rather than on the code

| | What it blocks |
|---|---|
| Trademark clearance for "Mela" | Using the name publicly at all. The repository stays private until it is settled |
| **The domain** — buy `melatickets.com` and `melatickets.co.uk`, then follow `runbooks/domain-setup.md` | Real email to anyone but you, `SUPPORT_EMAIL`, the legal pages' contact addresses, Sign in with Apple, the wallet buttons, HTTPS end to end |
| The trading entity | The legal pages, which show nothing until `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_DETAILS` are set |
| Apple Developer Program, £79 a year | Sign in with Apple, and nothing else. It is all four `APPLE_` values or none, so skipping it is safe |
| Mela's social accounts and a WhatsApp Business number | Nothing breaks without them. Set `SOCIAL_FACEBOOK`, `SOCIAL_INSTAGRAM`, `SOCIAL_TIKTOK`, `SOCIAL_YOUTUBE`, `SOCIAL_X` or `SOCIAL_LINKEDIN` (each a full `https://` address) and `SALES_WHATSAPP` (the international number) on the storefront's host, and optionally `SALES_EMAIL`. Each appears in the footer and under the organiser pages once set, and the site's search data names the accounts (decision 584). They are read at build time, so redeploy the storefront after setting them. **Set the same `SOCIAL_*` values on the `api` and `worker` services too**, where they name the accounts in every email's footer (decision 650); each service reads them when it starts. Doc 21 says which accounts to make first, and has their pictures and bios |
| Live Stripe keys | Taking real money. The schema refuses a live key outside production |

## What Claude needs from you

| For | Values | How to share |
|---|---|---|
| Google sign-in, locally | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Put them in `.env` yourself and say it's done |
| Apple sign-in | Apple Developer Program membership, then the four `APPLE_` values | At staging, in the hosting provider's secrets |
| Apple Pay and Google Pay | Nothing. A staging domain with HTTPS | At the release gate |
| Two-step verification | Nothing | — |
