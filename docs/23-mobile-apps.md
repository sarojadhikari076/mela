# 23. Mobile Apps

Mela on phones: two native apps, built with Expo on the platform that already exists. Decisions 966
to 981 and ADRs 0011 and 0012 record the choices; doc 12's Phase M is the checklist. This doc says
what each app holds, how it is built and why.

## Summary

| | **Mela** | **Mela Business** |
|---|---|---|
| For | Buyers, families, their households and relatives abroad | Organisers, palace staff, door staff, box office sellers, and Mela's own staff |
| Brings to the phone | The storefront (`apps/web`) | The dashboard (`apps/dashboard`), its console included, and the door app (`apps/door`) |
| Signs in with | One account, signed in or up by a code by email or text (Google and Apple with M0); no password (ADR 0015). Browsing, guest checkout and every link work without one | The same account, the same codes, and two-step per session before protected work |
| Works offline | Tickets and their QR codes, the family pages last seen, the gift table | The door (scan, search, passes), and the bookings, functions and orders last seen |
| Built | Second | First, aimed at the first paying palace (MP) |
| Bundle id | `com.melatickets.app` | `com.melatickets.business` |

**The web apps stay.** Every page keeps working in a browser, a link opens the web for anyone
without the app, and the web door stays as a fallback (decision 972). The apps are a second way in,
not a replacement.

## Why native, and why now

The owner decided on 20 November 2026 that Mela needs proper apps before launch, holding every flow
the storefront, dashboard and door app have. These are the things the web can't do well on a phone:

- **The door.** The web door decodes camera frames in JavaScript with jsQR every 120 ms. A native
  scanner decodes inside the camera pipeline. iPhone Safari has no vibration API, so the door's
  buzz is silent on iPhones today; native haptics and sound work on both platforms.
- **Printing.** iOS has no Web Bluetooth, and box office tickets and palace receipts in Nepal come
  off thermal printers.
- **Telling people things.** Web push on an iPhone only works for a site added to the home screen.
  A palace manager should hear about a new enquiry, and an organiser about a door problem, without
  that.
- **Paying.** Native Apple Pay and Google Pay sheets.
- **Keeping data.** Offline data lives in an encrypted database with its key in the Keychain or
  Keystore, which the OS doesn't treat as a website's cache.
- **Locking.** Staff phones hold attendee lists and money, and native apps can lock with Face ID
  or a fingerprint.
- **Being found.** Organisers and palaces look for software in the app stores.

## The owner's decisions, 20 November 2026

| Question | Answer | Decision |
|---|---|---|
| One app, two or three? | Two apps sharing code: Mela and Mela Business | 966 |
| Which side first? | The staff side | 967 |
| What does the first app aim at? | The first paying palace (MP), built properly, slice by slice | 967 |
| Who publishes? | The owner's personal Apple and Google accounts for now; the company once it exists | 979 |
| The staff app's name | Mela Business | 979 |
| Mela's own console in the app? | All of it | 974 |
| How does the buyer app keep someone's tickets? | Buyer accounts | 973 |
| Ways for buyers to sign in | A code by email, a code by text, Google, Apple; no password (ADR 0015) | 973, 1129 |
| Buyer accounts on the web too? | Yes, one account across web and app | 973 |
| Buying without an account? | Yes, guest checkout stays | 973 |
| Paying for builds | Expo's free tier, with builds on the owner's Mac when it runs out | 978 |

## What each app holds

Each row is a slice of doc 12's Phase M. The web has every page in this section today; the apps
add none of their own except a phone's settings (app lock, notifications).

### Mela Business

| Area | Screens | From | Phase |
|---|---|---|---|
| Shell | Sign in or up by a code (ADR 0015), two-step or a backup code before protected work, accept an invitation, switch organisation, switch account (up to eight, decisions 615 and 991), language, theme, app lock, delete account, sign out | Dashboard's `(auth)`, `(invite)`, `(add-account)`, `/switch`, `/account` | M1 |
| The palace's day | Today: the forward book with saait months, today's functions, dues. The calendar: BS month, week strip and hall timeline, holding a slot. Enquiries, appointments, holds, the waitlist. A booking: the quote and its sharing by SMS, WhatsApp or Viber, the hold, instalments, changes after agreement. Money: recording and voiding a payment, the receipt shared or printed, takings by cashier, dues and reminders. Functions and the function sheet. Headcount, arrivals and sharing the family's page | `/`, `/venue/calendar`, `/venue/bookings`, `/venue/functions`, `/venue/money` | M2 |
| The door | Events and functions to scan, gates, the scanner, manual search, letting in a whole order, undo, household passes ("how many?", late arrivals), stats, conflicts, sync state, signing out with unsent scans | `apps/door` | M3 |
| Box office | Choose an event and tickets, the buyer, how they paid, the sale's QR printed at 80 mm or sent, takings (built, decision 1008) | `apps/door`'s box office | M4 |
| The organiser on the go | Home: sales sentence, figures, chart, needs you, coming up, recent orders, live while open (built, decision 1009). Orders and attendees: search, the order with resend, edits, invoice and refund. Audience (built, decision 1010). Issues: inbox, replies, logging one (built, decision 1011). An event's overview, lifecycle actions and refund run (built, decision 1012); its door team and gates, arrivals, guests with CSV import, box office allocations (built, decision 1013). Finance, payouts and statements, entertainment tax (built, decision 1014, in the Money tab) | Dashboard's `/`, `/orders`, `/audience`, `/issues`, `/events/[slug]/*`, `/finance`, `/payouts` | M5 |
| Setup | Sign up and create an organisation. The new-event wizard. Tickets as reorderable lists in place of the drag board, with releases, sales rules and images. Options, capacity pools, promotions and batches. Event settings and images, preview. Venue setup: halls and parts, shifts, price card, packages, add-ons, peak prices, terms. Organisation settings: general, branding, public profile, payments with Stripe's onboarding in an in-app browser, the rupee check, tax, plan, team and invitations, activity. Account: profile, preferences, notifications, security (two-step, linked Google and Apple, devices), organisations | Dashboard's `/sign-up`, `/organizations/new`, `/events/new`, `/events/[slug]/*`, `/venue`, `/settings/*`, `/account/*` | M6; sign-up (1022), the account (1017) with the start page (1028), the team (1018), every organisation settings page (1019, 1021, 1025-1027), venue setup (1020), event setup (1023) built; promo code batches stay the web's |
| Mela's console | Every `/platform` page, behind platform roles and two-step, in English as on the web | Dashboard's `/platform/*` | M7; every page built (1029-1032), "View as organiser" the web's |

### Mela

Built so far (decisions 1035 to 1039): Discover, Tickets, Functions, Account and Search; an
event's page, listings, organiser, artist, venue and city pages; choosing tickets and checkout to
Stripe's sheet; an order's QR codes (offline too), its calendar entry, sharing, PDF and invoice;
signing in or up by a code (decision 1129), Find my tickets, and an account's proved mobiles and addresses; links from the
storefront (1040); tickets kept on the phone without an account (1041); and the families and
guests rows below (1042 to 1045); help and rights (1048, 1049, 1051); pushes (1050); and a
family's own functions planned on Mela in the Functions tab, each with its plan to tick off, its
ceremonies and its vendors and money (1114, K1.7's first step), starting one (1115), and its
plan kept on the phone (1117). Since A5 (1127) every function is the account's, read on its
session: signed out, Functions asks to sign in, and every guest list invites from the account's
contacts. Since decisions 1128 to 1132 (ADR 0015) Mela is the takers' app the storefront's `/me`
mirrors: Contacts kept by hand or brought in from the phone's address book (`expo-contacts`, only
those picked leave the phone), Send invitations on every guest list (to a guest's Mela app, else
by email, else by text), each household saying how it was sent, the function's public invitation
shared from the share sheet, and the account's own Invitations in the Functions tab beside those
opened on the phone.

| Area | Screens | From | Phase |
|---|---|---|---|
| Account | Sign up and in five ways, proving another email or mobile, language, theme, notifications, delete account, sign out | New (decision 973) | B1, B2 |
| Tickets | My tickets with QR codes offline; Find my tickets without an account; an order with its PDFs, invoice, calendar, directions and sharing | `/find-tickets`, `/orders/[code]` | B2 |
| Discover | Home, events with filters, an event page, organiser, artist, venue and city pages, sharing | `/`, `/events`, `/e/[slug]`, `/o`, `/artists`, `/venues`, `/cities` | B3 |
| Checkout | Tickets, details (email or mobile, tickets by SMS with a phone code, names, billing, promo code, the hold's timer and an ended hold), paying, a free order, confirming, done | `/e/[slug]/checkout/[id]` | B4 |
| Families | My functions, a palace's and the family's own (1114); starting one (1115); its plan (1117); a function's page with its plan, ceremonies and money; the family's page (the day in BS and AD, money and receipts, headcount, households, delegates, sharing); accepting a quote; receipts; the gift table, offline; the sagun ledger; setting up the page from abroad | `/f`, `/f/[bookingId]/*`, `/functions/[occasionId]`, `/q/[quoteId]`, `/receipts/[receiptId]` | B5, K1.7 |
| Guests | A household's invitation and pass; the account's Invitations; the page from abroad and its blessings | `/i/[householdId]`, `/me/invitations`, `/a/[key]` | B5, A |
| Contacts | The account's contacts, by hand or from the phone's address book; inviting from them; sending invitations; sharing a function's invitation | `/me/contacts`, `/invite/[code]` | A |
| Help and rights | Reporting a problem and following it, complaints to Mela, my data (export and erase), legal pages | `/e/[slug]/help`, `/issues/[reference]`, `/complaints`, `/my-data`, legal pages | B6 |

### Phase K, planned (doc 24)

Mela Business gains a vendor mode for organisations that offer services (decision 1095): Today,
Leads, Calendar, Jobs and Me, beside the palace's and the organiser's tabs. Mela's tabs become Home
(functions hosted and invitations), Explore (vendors, events, saait), Inbox (offers, chats,
invitations), Tickets and Me, with each function's hub (overview, plan, vendors, guests, money,
sagun, abroad) in K1 and K3. Rows land in the tables above as each slice is built.

### What stays on the web only

- **The marketing pages** for organisers and palaces, and pricing. Mela Business links to them.
- **The hall's screen** (`/a/<key>/screen`), which runs in a TV's browser.
- **`door.melatickets.com`**, the fallback scanner (decision 972). It gets fixes only once Mela
  Business's door passes M3's exit test.

## The stack

These were the current versions on npm on 20 November 2026. M1 pins the newest set that fits
(`npx expo install --check`), as doc 05's policy says, and moves this table into doc 05.

| Layer | Choice | Version | Why |
|---|---|---|---|
| Framework | Expo, with development builds | SDK 58 | Native modules without leaving TypeScript, and config plugins in place of hand-edited native projects. A framework is how React Native's own docs say to start. Expo Go isn't used |
| Native runtime | React Native, New Architecture, Hermes V1 | 0.88.1 | What SDK 58 ships. Hermes lacks `toSorted`, `toReversed`, `toSpliced` and `groupBy`, which ESLint refuses in the apps and the packages they bundle (decision 999) |
| React | react | 19.3.0, exactly | React Native's renderer is built against one React version and refuses any other. It sits in a `mobile` catalog, and the web keeps its own (decision 968) |
| Language | TypeScript, strict | The repo's 6.0 | React Native 0.87's strict API forbids deep imports from `react-native/Libraries` |
| Navigation | Expo Router | 58 | File routes, as in Next.js. Typed routes, native tabs, stacks and sheets, and universal links routed by path |
| Components | HeroUI Native | 1.1.1 | HeroUI's design language and accessibility on native, at HeroUI's defaults (decision 969) |
| Styling | Uniwind on Tailwind | 1.14 / the repo's 4.3 | Tailwind 4 classes and CSS variables on native, so Mela's tokens are shared with the web. Pin a version only once the platform-variant leak (uniwind#668, heroui-native#507) is confirmed fixed in it |
| Motion and gestures | Reanimated, Worklets, Gesture Handler | 4.7.1 / 0.13.0 / 3.3 | HeroUI Native's peers, at Expo's pins |
| Sheets | `@lodev09/react-native-true-sheet` | 4.1 | HeroUI Native's bottom sheet is built on it; both apps carry it, as Android's menus are a bottom sheet (decision 1081) |
| Lists | FlashList | 2.3.2 | Recycling lists for orders, events, issues and attendees, in `PagedList` (decision 1015) |
| Blur | `expo-blur` | 58.0.6 | The page blurred behind a short form's sheet on iOS (`SheetBackdrop`, decision 1082); pickers and menus blur through the sheet library's own `dimBlur`, on iOS only (Android keeps Material's scrim, decision 1083) |
| Release builds | `expo-build-properties` | 58.0.12 | R8 on for Android release builds, with the keep rule WorkManager's Room database needs and Stripe's `-dontwarn`, in the shared config so a prebuild keeps them (decision 1085) |
| Reordering | `react-native-sortables` | 1.10.1 | Tickets in their categories and the categories, dragged by a grip; JavaScript on Reanimated 4 and Gesture Handler 3 (decision 1080) |
| Icons | expo-symbols | 58 | SF Symbols on iOS and Material Symbols on Android, the native tabs' own sets, named by meaning in one type-checked registry (decision 1015) |
| Compiler | React Compiler, through Expo's `experiments.reactCompiler` | Expo's | Every component and hook memoised at build time, so rows and sections re-render only when what they read changes (decision 1015) |
| Images | expo-image | 58 | Disk cache, placeholders, WebP and AVIF |
| Fonts | expo-font, embedded at build time | 58 | As on the web: Space Grotesk and Archivo in Mela, Inter in Mela Business, Noto Sans Devanagari in both. Embedded by its config plugin and named by PostScript name, so both platforms agree; Uniwind's `--font-*` variables pick a face per weight, and `@mela/native/text`'s `Text` starts in Inter (decision 994) |
| Server data | `@mela/api-client` (hey-api) and TanStack Query | The repo's 0.99 / 5.106 | The dashboard's generated client and query options. The cache is persisted for offline reads |
| Local database | expo-sqlite with SQLCipher, and Drizzle ORM | 58 / 0.45 | One encrypted database per signed-in person, a typed schema, migrations shipped in the app, and live queries for the door (decision 970). M1's holds one table of kept answers through expo-sqlite alone; Drizzle comes with M3's door tables (decision 994) |
| Secrets | expo-secure-store | 58 | Keychain and Keystore, this device only, for the session and the database's key |
| Auth | Better Auth with `@better-auth/expo`; expo-apple-authentication; `@react-native-google-signin/google-signin` | 1.7.26 / 58 / 17 | The API's own auth, with the session in the secure store, and the native Apple and Google sheets signing in by ID token (decision 985) |
| Payments | `@stripe/stripe-react-native` | 0.81.0, Expo's pin | PaymentSheet with Apple Pay and Google Pay on the organiser's connected account (decision 976) |
| Scanning | expo-camera, or VisionCamera with its ML Kit barcode plugin | 58 / 5.2 | Chosen by M3's measured spike (decision 971) |
| Ticket signatures | `@noble/curves` | 2.4 | Audited, dependency-free Ed25519. Hermes has no WebCrypto |
| Randomness | expo-crypto | 58 | `getRandomValues` and `randomUUID` on Hermes |
| Languages | use-intl, `@formatjs/intl-pluralrules`, expo-localization | The repo's 4.14 / 7.1 / 58 | The door app's ICU messages. Hermes has no `Intl.PluralRules`, so the polyfill is forced |
| Forms | React Hook Form with Zod | The repo's | The same schemas as the API and the web |
| Network state | expo-network | 58 | Online state for TanStack Query, Better Auth's client and the sync loops (decision 989) |
| Live updates | `expo/fetch` streaming | 58 | The dashboard's server-sent events while the app is open, read by `useLive` with Expo's `TextDecoderStream` (decision 1009); push while it's closed |
| Push | expo-notifications with Expo's push service | 58 | One way to send to Apple and Google, from the worker (decision 977) |
| Device | expo-haptics, expo-audio, expo-print, expo-sharing, expo-clipboard, expo-calendar, expo-contacts, expo-image-picker, expo-web-browser, expo-local-authentication, expo-screen-capture, expo-background-task | 58 | Scan feedback; printing and sharing; picking people from the phone's address book to invite, only those picked sent (decision 1131, `Contact.getAllDetails` from the SDK's new API); images, and CSV imports through expo-file-system's own picker (decision 1013); Stripe onboarding and wallet pages in an in-app browser; app lock; no screenshots of codes or the ledger; sending queued work in the background |
| Errors | `@sentry/react-native` | ~8.28, Expo's pin | The platform's error tool, with release health and source maps. Not installed yet: 8.28.1 aborts a React Native 0.88 debug build, so it waits for the release builds (decision 994, doc 20) |
| Builds and updates | EAS Build, Submit and Update, on the free tier; local builds on the Mac | n/a | Decision 978 |
| Tests | Vitest; jest-expo with React Native Testing Library; Maestro | The repo's 5.0 / 58 / 14.1 / current | Decision 980. Jest runs Reanimated's web code, with React Native Web as a test-only dependency (decision 983) |

## Architecture

### Repository

```
apps/
├── mobile/        # Mela: buyers, families and guests (Expo)
└── business/      # Mela Business: organisers, palaces, door, box office, console (Expo)
packages/
├── native/        # What both apps share: theme, components, auth, API, storage, sync, i18n, push
└── door-core/     # The door's offline rules, run by apps/door and Mela Business
```

- **`packages/native`** has one subpath for each concern: `theme`, `ui`, `auth`, `api`, `storage`,
  `sync`, `i18n`, `notifications` and `device`. It is the only shared package that knows React
  Native. `contracts`, `pricing`, `i18n` and `api-client` stay platform-free, as they are now.
- **Inside each app**, the dashboard's four layers apply, enforced by dependency-cruiser:
  - `src/app`: Expo Router routes. Nothing imports a route.
  - `src/features/<area>`: an area never reaches into another.
  - `src/shared`
  - `src/lib`
- **One React per app.** Metro resolves `react`, `react-native` and `@tanstack/react-query` from
  the app, never from a workspace package's own `node_modules`. A test fails if a bundle holds two
  copies of any of them. Shared packages take React as a peer.

### Talking to the API

- **The origin.** The apps call `https://api.melatickets.com` directly, not through a Vercel
  proxy (decision 975).
  - Every request says which app, version and platform sent it (`x-mela-app: business/1.2.0
    (android)`).
  - `GET /v1/app-versions` names the oldest version of each app the API still serves. Below it,
    the app asks to be updated and does nothing else.
- **The client.** `@mela/api-client`'s SDK, given the base URL and the session cookie that Better
  Auth's Expo client keeps.
  - Reads go through TanStack Query, and its cache is persisted to the encrypted database. The
    Today, bookings, orders and tickets last seen open offline, with the time they were fetched.
    Each account's answers are kept in its own database and read back as it comes into use, for
    seven days and never across a release; answers about the phone, which hold session tokens,
    are never kept (decision 994).
  - Writes need a connection, and each is idempotent by the key the API already takes: payments
    recorded, box office sales, refunds.
  - Only two writes queue offline, the two the server already replays safely: door scans and gifts
    (decision 970).
- **Live updates.** A screen that's live on the dashboard reads the same server-sent events through
  `expo/fetch` while it's open. While the app is closed, push does that job.

### Signing in

- **Mela Business**
  - Better Auth with its Expo plugin. The session cookie lives in the secure store.
  - A code emailed or texted, which signs in or up (ADR 0015, decision 1129); Google and Apple
    through their native sheets once M0's credentials exist. An owner's, admin's or finance's code
    session passes the authenticator app once, or a backup code, before protected work
    (decision 1130).
  - Up to eight accounts, and switching organisation, both as on the dashboard. The accounts are
    a sheet from the initials on home: switch, add another, Settings, sign out of one or all. A
    switch starts every screen afresh as the new account (decision 991); with the encrypted cache,
    each account's answers live in its own database.
  - App lock with Face ID or a fingerprint, offered at first sign-in and asked again after five
    minutes away. It is the phone's, like the theme, and the language the account's (decision 990).
- **Mela.** Buyer accounts, described below, signing in or up by a code emailed or texted and
  nothing else (decision 1129); Mela does no organisation's protected work, so it never asks for
  two-step. Browsing, guest checkout and every link work signed out.
- **Signing out** deletes that person's database, its key and the cached reads. A session the API
  refuses does the same on next contact, whether `GET /v1/me` refuses it or Better Auth, reading
  the session again, finds none; the next account on the phone takes over (decision 994). In both
  cases the door's unsent scans are sent first, or shown, as the web door's sign-out dialog does.
- **Reinstalling.** iOS keeps the Keychain after an app is deleted, so the first launch after an
  install signs the last one's session out and forgets its theme and lock (decision 994).
- **Invitations** open in the app at the dashboard's path, `/invite#token`: join as the invitee,
  switching to or adding their account first if another is in use (decision 994).
- **No password anywhere** (decision 1129): an account made by a code may create an organisation
  or join a team as it is, so decision 1058's first password is gone.

### Buyer accounts (decision 973, ADR 0012)

- **One user table.** A buyer account is a Better Auth user with no organisation. Someone who also
  works for an organiser has one account and uses it in both apps.
- **Four ways in, and no password** (ADR 0015):
  - a code by email, through Better Auth's email OTP plugin, which every app uses;
  - a code by text, through Better Auth's phone-number plugin. It sends through `SmsSender`, within
    `CodeAllowance`'s limits and only to `SMS_COUNTRIES`;
  - Google;
  - Apple.
- **Which orders an account sees.** Those placed with a contact the account has proved: the email
  it signed up with or proved, or a mobile proved with a code. This is exactly how Find my tickets
  works (decision 455).
  - Nothing is moved or merged, and no order is re-pointed.
  - A number someone merely typed on an order still reaches nothing.
- **Family pages.** A proved mobile also opens the family pages and functions that number
  reaches, on the account's session (decisions 1124, 1127); Mela keeps no family proof of its own.
- **Guest checkout stays.** A guest's order appears in the account once its contact is proved.
- **Deleting and exporting.** Both run through the existing self-service erasure and export, keyed
  by the account's proved contacts, in the app and on the web. Apple requires deletion inside the
  app.
- **The storefront** gets Sign in, My tickets and My functions in its header. The dashboard's
  sign-in stays for staff.
- **App sessions** last 60 days and renew with use, so a texted code is rare.

### Offline

One SQLCipher database per signed-in person:

- its key is 256 random bits, kept in the secure store for this device only, readable after the
  phone's first unlock;
- Drizzle defines the schema, and migrations run when it opens.

| Holds | App | Rules |
|---|---|---|
| The door's manifest, queued scans and conflicts | Business | Doc 07's, unchanged. The server is asked first, with a 2.5 s timeout. Otherwise `@mela/door-core` judges on the phone, within 12 hours of the last contact and before `validUntil`. Sync runs every 15 s, on reconnecting and on returning to the app, 500 scans a batch, and the server's unique index decides a ticket let in twice |
| Gifts written at the gift table | Mela | Decision 952's, with the phone's own database (decision 1041) in place of the sealed IndexedDB vault: a `gift_table` row per function, sent every 15 s while open, on returning and on reconnecting (decision 1044) |
| Tickets and their QR codes | Mela | Refreshed whenever online. The QR is the signed credential the API issued, so a door verifies it the same way either way |
| Cached reads | Both | Shown offline with their age. Never used to decide anything about money |

A background task sends waiting scans and gifts when the OS allows it. The foreground loop is what
guarantees they go. The door's task (decision 1007) sends only the account in use's scans, and
leaves an event whose door is open on screen to that screen's session.

### The door on a phone

- **`@mela/door-core`** holds the door's rules, moved from `apps/door/src/lib` with their tests
  (decision 1003): `judgeOffline`, manifest paging (`readManifest`), sync batches (`sendQueued`)
  and applying the sync's answer (`applySync`), search, passes and the API's replies, run for one
  event by `DoorSession` behind the ports each door gives it (decision 1004). The web door
  imports it, so both doors judge alike.
- **The signature** on `tp1.<ticketId>.<keyId>.<sig>` is checked with `@noble/curves`'s Ed25519
  (2.4.0, RFC 8032's strict rules, as Node's crypto signs) against the manifest's public keys, as
  ADR 0006 describes; the web door uses the same check since decision 1003.
- **The scanner:**
  - full-screen camera, reading continuously;
  - the same code ignored for two seconds after a verdict;
  - a verdict screen with colour, words, haptics and sound;
  - torch;
  - a manual search reachable with one hand.
- **In the app** (decision 1005): `/door` lists what an account may scan; an event's door has the
  camera, the verdict with its haptic, "how many?" for a pass, search, undo and conflicts, on
  `DoorSession`, its state in the account's `door` table. The Functions tab and Home open it for
  the roles that do check-in. The camera is Expo's until the spike below decides. Late arrivals,
  a whole order and every door's count came in decision 1006; a sound with each verdict, which
  keeps to the silent switch, and the background task in decision 1007.
- **A spike comes first** (decision 971). It compares expo-camera with VisionCamera on the
  reference Android and an iPhone, measuring three things: time from a code coming into view to
  the verdict, reads per minute, and battery over an hour. The target is 300 ms to a verdict,
  offline.

### Payments in Mela (decision 976)

- **Stripe.**
  - Starting a payment already returns `publishableKey`, `accountId` and `clientSecret`.
  - The app starts Stripe on that connected account and shows PaymentSheet, with Apple Pay
    (merchant id `merchant.com.melatickets`) and Google Pay.
  - It then calls `/checkouts/:id/payment/confirm`, as the web does.
- **Khalti and eSewa.** Each provider's page opens in an in-app browser session and comes back by
  universal link. They read "Coming soon" until decision 427's conditions are met, as on the web.
- **Never in-app purchase.** Tickets and bookings are used outside the app, so the stores' rules
  require paying for them outside their billing. The palace plan is invoiced and never sold in
  either app.

### Links into the apps

The storefront and the dashboard serve `apple-app-site-association` and `assetlinks.json`. A link
opens the web when the app isn't installed, and email and SMS links stay as they are.

| Link | Opens |
|---|---|
| `melatickets.com` `/e/<slug>` (not its checkout or help), `/orders/*`, `/o/*`, `/artists/*`, `/venues/*`, `/cities/*`, `/events`, `/find-tickets`, each under `/ne` too (built, decision 1040); `/f`, `/f/<booking>` and its `/table`, `/gifts` and `/abroad`, `/i/*`, `/q/*`, `/receipts/*`, `/a/<key>` (not `/screen`), the same way (built, decision 1042); `/issues/*`, `/my-data` with B6 | Mela |
| `app.melatickets.com` `/venue/*`, `/invite`, and `/switch` into a venue page (iOS only: Android can't match a query); `door.melatickets.com` (M3) | Mela Business |

Mela Business claims only the dashboard pages it has a screen for (decision 1002), so a link to an
event or a setting stays in the browser rather than opening an app that can't show it. The app
opens each at its own screen (`/venue/bookings/:id` at a booking, `/venue/functions` at the
Functions tab; a venue page it lacks at Today), and `/switch?org=&to=` makes the email's
organisation the one in use first. The paths live in `@mela/contracts` (`native-links.ts`), which
the dashboard's files, the app's mapping (`+native-intent.tsx`) and a test of `app.config.ts` all
read. The dashboard serves the files once `APPLE_TEAM_ID` and `ANDROID_CERT_FINGERPRINTS` are set
on its host, and Not found until then.

A link's fragment (`#token`, `#key`) reaches the app intact, so a token never moves into a query
string. Expo Router drops a native link's fragment, so a screen reads it from the link itself
(`lib/link.ts`, decision 992). The team invitation, `/invite#token`, is the one Mela Business
answers at that path, through its own scheme until these files exist.

### Push (decision 977)

- **Devices.** The `notifications` module has a `device` table (decision 1001): the session that
  registered it, the person, the app, the platform, the Expo push token, the language and when it
  was last seen. The app registers at sign-in, at each switch of account and as the language
  changes; the row goes with its session, so signing out anywhere stops the pushes. A build with
  no EAS project (every development build until M0) can't be given a token, and Settings says so.
  Both apps take this from `@mela/native/push` (decision 1050): permission, asking, registering,
  Android's channel and a tapped push; each keeps which pushes it lists and whose a tap is.
- **Sending.** The worker sends from outbox events through Expo's push service, which reaches Apple
  and Google through one call, and drops a token Expo says is dead. Locally a push is an email in
  Mailpit to `<user id>@push.localhost`, as an SMS is.
- **Asking.** Today offers pushes once, after the app lock's offer, saying what they are before iOS
  asks. Settings › Notifications shows the phone's answer, sends a refused one to the phone's own
  Settings, and has a switch for each push the person's roles are sent. Mela offers them once over
  the account's tickets, and Account › Notifications has a switch for each, a family's two only
  for an account that proved a host's number.
- **Tapping.** A push carries the account, the organisation and one of the app's own paths; a tap
  switches to them if need be, closes any open sheet and opens the screen. Mela's carries the
  account and the path; a tap for an account not signed in says so.
- **The first notifications:**
  - Mela Business: built, a new enquiry (to whoever writes bookings, not whoever logged it), the
    morning's functions and the families owing tomorrow (at 07:00 in Nepal), an event's first sale,
    a ticket selling out and a new issue (decision 1016, to the event's own people among those
    scoped to events); to come, a hold about to lapse, a door's sync conflicts, a refund run
    finished.
  - Mela: built (decision 1050), tickets ready, the day before (from 10:00 on the event's own
    clocks), an event moved or cancelled (once an account, however many orders it has), a
    household's answer and a blessing waiting (to accounts that proved the host's number), a
    reply to a reported problem, and a function's plan at 08:00 in Nepal to whoever has tasks
    falling due that day or a week on (decision 1116).
- **What a notification says.** What happened and where. Never a code, an amount, a mobile number
  or an email address: the app fetches the rest once it's opened. Each kind can be turned off in
  Account › Notifications, which the dashboard already has.
- **Expo becomes a sub-processor** (doc 09).

### Printing

expo-print opens the system print dialog (AirPrint, or Android's print service) and makes PDFs to
share: receipts, function sheets, and box office tickets at 80 mm. Bluetooth thermal printers
(ESC/POS) wait until the December visits name the printers palaces and box offices use.

### Look and feel

- **HeroUI Native at its defaults**, in Mela's colours, with the phone's own shapes, spacing, type
  and parts: doc 04's "Mela Business on a phone" (decision 1015). Forms are cards of 48-point rows
  (`FormGroup`), several answers are picked in a sheet, dates in Mela's own calendar sheet, and the
  organisation's brand colour is Mela Business's accent, an organiser's on their pages in Mela
  (decision 1080).
- **One colour source.** The web's `packages/ui/theme.css` sets every colour. `pnpm native:theme`
  writes the tokens HeroUI Native reads into `packages/native/theme.css`, and a test fails when the
  two drift (decision 987). The phone's radius is HeroUI Native's own, in `packages/native/shape.css`
  after it (decision 1015).
- **Native where it counts:** tabs, stacks, sheets, haptics, the share sheet and system pickers.
  Mela Business's tabs are Expo Router's `NativeTabs`: a venue's are Today, Calendar, Bookings,
  Functions and Takings; the header names the organisation and opens a sheet to switch it; each
  page scrolls under iOS's floating bar with UIKit's insets (decision 995).
- **Icon and splash:** marigold with the ink mark for the icon, as on the web; the splash is the
  mark on the app's own background, ink on light and marigold on dark (doc 04, decision 995).
  HeroUI Native has no calendar and HeroUI Native Pro isn't bought (its parts were studied and
  rebuilt on the free ones, decision 1015), so the Bikram Sambat month grid is
  Mela's own, as it is on the dashboard. On a phone it is the whole month, a cell a day, rather
  than the dashboard's week strip, with the chosen day's halls under it; a slot opens as a page
  sheet, as iOS's Calendar opens a new event (decision 996).
- **One type scale and one title** (decision 1064): every size is a step of `type.css`, which lint
  holds, and a screen's title is `ScreenTitle` at `large` (Mela's tabs), `title` (Mela Business's
  tabs and public pages) or `page` (pushed pages). A screen that throws shows `ScreenError` with
  Try again inside the app's own stack, and an unknown route shows `+not-found`.
- **Nepali throughout:** Noto Sans Devanagari, Nepali digits where the web uses them, and BS dates
  beside AD.
- **Dark mode** follows the system, unless the account chooses.
- **Reduced motion** is respected.
- **Tablets.** From 768 points wide, the calendar and box office reflow into two columns. The
  visits ask whether front desks use tablets.

### Performance budgets

Each phase's exit measures these on the reference Android, a phone like those palace staff carry,
chosen in M0.

| Measure | Budget |
|---|---|
| Cold start to the first useful screen | 2.5 s on the reference Android, 1 s on a recent iPhone |
| Door, offline: code in view to verdict | 300 ms |
| Lists of 5,000 rows | No visible dropped frames at 60 Hz |
| Android download | Under 30 MB for each app |
| An hour of scanning | No growth in memory |

### Security (decision 981)

- **Storage.**
  - The session and the database key are in the Keychain or Keystore, this device only, readable
    once the phone has been unlocked since it started, so the door's background send works with
    the phone locked in a pocket (decision 1063).
  - The database is encrypted with SQLCipher.
  - Android backups leave out both.
  - Nothing secret is in the app bundle: an `EXPO_PUBLIC_` value is public by name.
- **No certificate pinning.** A pinned certificate turns a routine renewal into an outage for every
  installed copy. TLS with HSTS, and the API's own checks, stay the defence.
- **App lock** in Mela Business, as under Signing in.
- **Screens that can't be captured.** Codes, backup codes and the sagun ledger block screenshots
  and recording, and are hidden in the app switcher.
- **The API decides.** The console needs a platform role and two-step, as on the web. The app only
  hides what someone can't use. A refused session on any request sends the app to its signed-out
  screen, and every request gives up after 10 seconds (decision 1063).
- **Store disclosures.** iOS's privacy manifest and Android's data safety form list exactly what
  each app collects.

### Accessibility

- VoiceOver and TalkBack labels on every control.
- Dynamic Type up to the largest accessibility size, with nothing clipped.
- 44-point touch targets.
- Contrast checked in both themes.
- Nothing said by colour alone: the door's verdict also says it in words.

### Testing (decision 980)

| What | Tool | When |
|---|---|---|
| Pure logic: `door-core`, `pricing`, `contracts`, `i18n` | Vitest | `pnpm check` |
| `@mela/i18n` on Hermes | A golden file written by Node (`pnpm --filter @mela/i18n golden`), compared on a simulator and an emulator at the development build's `/golden` | M1, and every SDK upgrade |
| Components and screens | Jest (jest-expo) with React Native Testing Library | `pnpm check`. Jest because React Native's test tooling is built for it, the one exception to Vitest |
| Flows | Maestro, on an iOS simulator and an Android emulator, against the `mela_e2e` stack | `pnpm test:mobile`, before every release |
| Devices | A checklist on the two test phones: camera, offline, printing, push, payments | Each phase's exit |

Money, inventory, auth and tenancy stay test-first. The API's new parts (buyer accounts, devices,
app versions) get integration tests like any other module.

### Builds, releases and updates (decision 978)

- **Profiles:**
  - `development`: a development build calling the local API over the LAN;
  - `preview`: the live demo, for testers;
  - `production`.
- **Store builds** run on EAS's free tier, or `eas build --local` on the Mac once the month's free
  builds are spent. EAS Submit uploads them.
- **JavaScript-only changes** reach phones as EAS updates.
  - The runtime version is the native fingerprint, so an update never reaches a build it doesn't
    fit.
  - An update downloads in the background and applies at the next cold start, never in the middle
    of a scan or a sale.
- **ADR 0009 holds: a push deploys nothing.**
  - `pnpm release business` and `pnpm release mobile` build or update only a commit `pnpm gate` has
    stamped.
  - The gate gains each app's types, lint, tests and an `expo export`.
- **On real phones before the paid accounts** (decision 1074): the iPhone from Xcode on a free
  Apple ID, built with `APPLE_PERSONAL_TEAM=<team id>` (no push, Apple Pay, Sign in with Apple or
  links; seven days per install), and Android as a release APK installed from a file. A Release
  build reads no address from `.env.development`, so it talks to the live hosts (decision 1084).
- **The way to the stores:**
  1. TestFlight and Play's internal testing.
  2. While the Play account is personal, a closed test with 12 testers for 14 days.
  3. Production, with a staged rollout.
  - Store reviewers sign in with demo accounts on the live demo.

## Changes outside the apps

| Change | Where | Phase |
|---|---|---|
| A `mobile` catalog, Metro's single React, React Native lint and TypeScript presets in `packages/config`, dependency-cruiser, knip and jscpd covering the apps, and the gate running them | Repository tooling | M1 |
| `better-auth` to 1.7.27 with `@better-auth/expo`; the apps' schemes as trusted origins; Apple and Google accepting the apps' ids | API `identity` | M1 |
| A direct client counted by Railway's forwarded address. The edge secret applies to the web proxies only | API `core/http` | M1 |
| `@mela/api-client` with no `process.env` or DOM types in what the apps import, and a fallback for `AbortSignal.timeout` | `packages/api-client` | M1 |
| One token source for the web theme and the apps | `packages/ui`, `packages/native` | M1 |
| The app headers and `GET /v1/app-versions` | API | M1 |
| `api.melatickets.com` serving the API | Railway (the owner's) | M0 |
| `device`, and push from the worker | API `notifications` | M2 |
| Universal-link files | `apps/dashboard`, `apps/web` | M2, B2 |
| `@mela/door-core`, with `apps/door` importing it | `packages/door-core`, `apps/door` | M3 |
| Buyer accounts | API `identity` and `privacy`, `apps/web` | B1 |
| An account's data and deletion, its reports (`issue.reporter_user_id`), and Mela's pushes on a `buyer.push` outbox topic | API `buyers`, `privacy`, `issues`, `notifications` | B6 |

## Order

**M0 → M1 → M2 → M3 → M4 → R1 → M5 → B1 → B2 → B3 → B4 → B5 → B6 → R2 → M6 → M7** (decision 967).
Doc 12's Phase M has each step's checklist and exit test.

- M2 to M4 put in staff's hands what the first paying palace and the first Nepali event need.
- R1 takes Mela Business to testers and the stores.
- The organiser's day-to-day comes next, then the buyer app.
- Setup on the phone and the console come last: organisers set up at a desk (doc 01's principle
  3), and the console serves Mela's own staff.

B1 touches only the API and the storefront, so it can run as a parallel stream (decision 462) once
M1 is in.

## For the December visits

- Do front desks use a tablet, a laptop or only phones?
- Which receipt and ticket printers do palaces and box offices use: Bluetooth, USB or none?
- Which phones do staff carry, with which Android version and how much free storage? Is one door
  phone shared between staff?
- Would a manager want a notification for each enquiry, or a morning summary?

Doc 16 has the risks.
