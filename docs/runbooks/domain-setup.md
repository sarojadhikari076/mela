# Setting up the domain

Mela's addresses, from two unregistered names to HTTPS on every app, email a stranger can receive,
and a session that survives a sign-in. Everything here is done once.

**You are in the right place if** the apps still answer on `*.vercel.app` and the API on
`*.up.railway.app`, Resend delivers only to your own address, or `SUPPORT_EMAIL` is unset.

Nothing in this file has ever been run. It is written from each vendor's current documentation and
from this repository's own configuration, so expect to correct it as you go — and please correct it
as you go.

## What you have at the end

| Address | What answers | Where it is hosted |
|---|---|---|
| `melatickets.com` | The storefront, and every buyer's link | Vercel, `apps/web` |
| `www.melatickets.com` | A redirect to the apex | Vercel |
| `app.melatickets.com` | The organiser dashboard | Vercel, `apps/dashboard` |
| `door.melatickets.com` | The door scanner | Vercel, `apps/door` |
| `api.melatickets.com` | The API | Railway, the `api` service |
| `mail.melatickets.com` | Nothing you visit. The sending domain for every email | Resend |
| `melatickets.co.uk` | A redirect to `melatickets.com` | Cloudflare — **not registered yet**, see step 7 |

The name was chosen in doc 14, decision 388. Both names were confirmed free at Verisign and Nominet
before it was taken; every short `mela.*` is registered to somebody else, `mela.co.uk` included.

**`mela.tickets` was rejected on price,** not on taste: the registry prices `.tickets` as a premium
TLD at roughly $310 the first year and $350 to $760 every year after, forever.

**`melatickets.com` was registered on 9 November 2026** and is live on Cloudflare's `paityn` and
`eric` nameservers. **`melatickets.co.uk` was deliberately left for launch** — nothing here needs it,
and step 7 is the only step that does.

## Before you start

| | Why |
|---|---|
| A Cloudflare account | You already have one, for R2. The registrar, DNS and the mail forwarding all live in it |
| A card on it | About £9-10 a year for the `.com` and a few pounds for the `.co.uk`, at cost. Billing is yours; Claude is never given a card |
| The Vercel and Railway dashboards open | Both hand you values that cannot be guessed, for the reason in each step |

### The one rule that breaks everything

**Every record in this runbook is DNS only — the grey cloud, never the orange one.** Cloudflare's
proxy in front of these hosts breaks each of them differently, and none of the three failures names
its cause:

- **Vercel** issues the certificate itself. Proxied, with Cloudflare's SSL/TLS mode on **Flexible**,
  the apex answers `ERR_TOO_MANY_REDIRECTS`.
- **Railway** detects the proxy and tells you so, after the domain has already failed to verify.
- **Resend** will not verify a proxied `CNAME` at all, and says so in its own documentation.

When something in this file does not work, check the cloud is grey before you check anything else.

## The records, in full

These are the values the three vendors returned for **this** domain, read from their APIs rather
than from a guide. Each step below says where its own came from and what breaks if it is wrong.
**Every one is DNS only — the grey cloud.**

| Type | Name | Value | Priority |
|---|---|---|---|
| `A` | `@` | `216.198.79.1` | |
| `A` | `@` | `64.29.17.1` | |
| `CNAME` | `www` | `10b646d5f77f2576.vercel-dns-017.com` | |
| `CNAME` | `app` | `2ff565e17909eb41.vercel-dns-017.com` | |
| `CNAME` | `door` | `9f96c26556f0b803.vercel-dns-017.com` | |
| `CNAME` | `api` | `<api-service>.up.railway.app` | |
| `TXT` | `resend._domainkey.mail` | the DKIM `p=MIGfMA0…` value from Resend's dashboard | |
| `MX` | `send.mail` | `feedback-smtp.eu-west-1.amazonses.com` | `10` |
| `TXT` | `send.mail` | `v=spf1 include:amazonses.com ~all` | |
| `CNAME` | `rsend.mail` | `send.forge.rmta.net` | |
| `TXT` | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@melatickets.com` | |

**The apex is two `A` records, and neither is `76.76.21.21`.** Vercel ranks
`216.198.79.1`/`64.29.17.1` first for this project and offers `76.76.21.21` only as a lower-ranked
fallback — which is exactly the value every older guide tells you to paste.

The DKIM value is a public key, not a secret, but it is 392 characters, so copy it from Resend's own
**Records** tab rather than retyping it.

## Two things that look like failure and are not

**HTTPS answers nothing for a few minutes after the records land.** Vercel and Railway each issue
their own certificate *after* DNS validates, and until it exists `curl` fails with exit 60 and an
empty status while plain `http://` already answers 200. Nothing is misconfigured; the certificate is
being issued. Railway says so plainly — its custom domain sits at
`CERTIFICATE_STATUS_TYPE_VALIDATING_OWNERSHIP` while the `CNAME` already reads
`DNS_RECORD_STATUS_PROPAGATED`.

**The apex can look missing from your own machine for half an hour, and it caches at three
levels.** Anything that looked the name up before the record existed cached the "no such record"
answer, and Cloudflare's SOA minimum is `1800`. In this setup that happened on **your Mac, your
ISP's resolvers, and in `dig`'s own path independently** — so flushing the Mac while the ISP was
still stale just re-fetched the stale answer, which looks exactly like the flush not working.

Diagnose it in this order, because each step rules out a layer:

```bash
dig +short @1.1.1.1 melatickets.com      # the truth
dig +short melatickets.com               # your ISP's resolver (dig skips the macOS cache)
curl -s -o /dev/null -w '%{http_code}\n' https://melatickets.com   # the macOS cache
```

The live countdown is in the SOA that comes back with the empty answer — `dig melatickets.com |
grep SOA`, where the first number is seconds remaining. Only flush the Mac once a public resolver
*and* your ISP both answer, or you will just cache the bad answer again:

```bash
sudo dscacheutil -flushcache && sudo killall -HUP mDNSResponder
```

To test the site through all of it, `curl --resolve melatickets.com:443:216.198.79.1`.

**Never point a tight polling loop at a Vercel hostname.** Watching one every 15 seconds for a few
minutes trips Vercel's bot mitigation, and the host then answers **403** with
`x-vercel-mitigated: challenge` and a `Vercel Security Checkpoint` page. It looks exactly like a
broken deployment, it is not, and a real browser passes the challenge invisibly. Poll no faster
than every 30 seconds, and prefer probing the origin service directly over going through Vercel.

### If you drive this through the APIs rather than the dashboards

A Cloudflare token scoped to `Zone → DNS → Edit` plus `Zone → Read` is enough for every record here.
**It will still fail `/user/tokens/verify` with "Invalid API Token"** — that endpoint needs
`User → API Tokens → Read`, which this token has no business holding. Verify it by listing the zone
instead: `GET /zones?name=melatickets.com`. A token that answers that one works.

## 1. Buy the names

Cloudflare dashboard → **Domain Registration** → **Register Domains**. Buy `melatickets.com` and
`melatickets.co.uk`. Each one arrives as a zone with Cloudflare's own nameservers already set, so
there is nothing to delegate and nothing to wait for.

**The `.co.uk` may not be buyable there.** Cloudflare's documentation confirms it *transfers* `.uk`,
`.co.uk`, `.org.uk` and `.me.uk`, and lists `co.uk` among its supported TLDs, but whether new
registrations are open has moved around since the rollout. If the search comes back empty, buy it at
any UK registrar, then add it to Cloudflare as a zone and set the registrar's nameservers to the two
Cloudflare gives you. Nothing else in this runbook changes — only the `.com` is load-bearing.

Turn on **WHOIS privacy** (it is free and on by default) and **auto-renew**. A ticketing platform
whose domain lapses stops selling and stops delivering tickets in the same minute.

**Proof:** `dig +short NS melatickets.com` answers with two `*.ns.cloudflare.com` names.

## 2. The three apps, on Vercel

Do this for each of the three projects, in this order: **add the domain to the project first, then
read the records off Vercel.**

| Vercel project | Domain to add |
|---|---|
| web (storefront) | `melatickets.com`, and `www.melatickets.com` |
| dashboard | `app.melatickets.com` |
| door | `door.melatickets.com` |

Project → **Settings** → **Domains** → **Add**. Vercel then shows you the exact record it wants.

**Do not paste an IP address out of a guide, including this one.** Vercel assigns anycast addresses
**per project**: many show `76.76.21.21`, newer ones show addresses like `216.198.79.1`, and a value
copied from another project leaves the domain stuck on *Invalid Configuration* or *DNS Change
Required* — a status that reads like a DNS fault rather than a wrong number. The same is true of the
`CNAME` targets, which are per-project hostnames like `d1d4fc829fe7bc7c.vercel-dns-017.com`.

So the records are, with **Vercel's own values** in the right-hand column:

| Type | Name | Value | Proxy |
|---|---|---|---|
| `A` | `@` | The apex `A` value shown in the web project's Settings → Domains | DNS only |
| `CNAME` | `www` | The `www` target shown in the same place | DNS only |
| `CNAME` | `app` | The target shown in the dashboard project | DNS only |
| `CNAME` | `door` | The target shown in the door project | DNS only |

Remove any other `A` or `AAAA` record on the apex first. Cloudflare will have added none, but a
parked-domain record is the kind of thing that survives a purchase.

Then make the apex the primary domain on the web project and **redirect `www` to it**, so there is
one canonical address for share cards, emails and Stripe. Vercel prefers `www` as primary, because a
`CNAME` gives it more routing freedom than a fixed `A` record; the apex is the better brand and the
`A` record is supported, so this takes the apex deliberately.

**Proof:** `melatickets.com`, `app.` and `door.` each answer 200 over HTTPS with a valid
certificate, `www` answers a redirect to the apex, and `vercel certs ls` lists a certificate.

## 3. The API, on Railway

Railway's `api` service → **Settings** → **Public Networking** → **+ Custom Domain** →
`api.melatickets.com`. Railway hands you **two** records.

| Type | Name | Value | Proxy |
|---|---|---|---|
| `CNAME` | `api` | `<api-service>.up.railway.app` | DNS only |

**For this domain Railway asked for that one record and no `TXT`** — its API returned a single
`DNS_RECORD_PURPOSE_TRAFFIC_ROUTE` entry, both times it was created. Railway's documentation
describes a `TXT` ownership record alongside the `CNAME`, and is emphatic that **a missing `TXT`
answers 404 on a resolving `CNAME`**, which looks exactly like a broken application. Wildcard
domains certainly get one. So: add whatever Railway shows you, and if a `TXT` appears beside the
domain later, add it then. Railway publishes no static IP, so there is no `A` record to fall back
on.

**Ask Railway's API for the domain's `status`, not only its `dnsRecords`.** On 24 Nov it showed
`verified: false` with a `verificationDnsHost` of `_railway-verify.api` and a
`railway-verify=…` `verificationToken`: the `TXT` ownership record this section said Railway never
asked for, which no dashboard view had shown. Add it as `TXT`, DNS only; that is what the
certificate below was stuck on. With it in place, `customDomainIssueCertificate` verified the domain
and issued the certificate within twenty seconds (decision 1076).

**The certificate can stick at `CERTIFICATE_STATUS_TYPE_VALIDATING_OWNERSHIP`, and it did here** —
through two domain creations and an explicit `customDomainIssueCertificate` (which returns `true`
and changes nothing), with the `CNAME` reading `DNS_RECORD_STATUS_PROPAGATED`, no CAA record on the
zone, and a healthy `SUCCESS` deployment on the service. While it is stuck the edge answers: plain
`http://` gives a 301, and `curl -k https://` gives a **404**, because the route exists but the host
is not claimed.

**If you delete and recreate the domain, Railway hands you a different `CNAME` target.** Ours went
from `<api-service>.up.railway.app` to `<new-target>.up.railway.app`, and Railway still reported the record
`PROPAGATED` while it pointed at the old one — so the status is not proof that the value is right.
Re-read `requiredValue` after any recreate and update Cloudflare to match.

**None of this blocks the product.** The browser only ever calls each app's own origin, and Next
proxies `/v1` server-side to Railway's generated `*.up.railway.app` URL, which is healthy
throughout. Step 4 moved the apps onto `api.` on 24 Nov. The custom API hostname matters for Sign in with Apple and the wallet buttons, not for
selling a ticket.

Wait for the green tick beside the domain before going on.

**Proof:** `curl https://api.melatickets.com/health/ready` answers 200, with `database: up`,
`redis: up` and a live worker heartbeat.

## 4. Point everything at the new addresses

Until this step the apps are reachable on the new names and still talking to the old ones.

**On Vercel**, per project:

| Project | Set |
|---|---|
| web | `API_URL=https://api.melatickets.com`, `WEB_URL=https://melatickets.com`, `DASHBOARD_URL=https://app.melatickets.com` |
| dashboard | `API_URL=https://api.melatickets.com`, `WEB_URL=https://melatickets.com`, `DOOR_URL=https://door.melatickets.com` |
| door | `API_URL=https://api.melatickets.com` |

**Never set `NEXT_PUBLIC_API_URL`.** It is an empty string on purpose. Each app's `next.config.ts`
reads `API_URL` at build time and proxies `/v1` to it, so the browser only ever calls the app's own
origin and the session cookie stays first-party. Setting it sends the browser straight to the API
and breaks sign-in, because the session cookie becomes cross-site (decision 388). A shared parent domain would now make a
cross-site cookie workable, but the proxy already works and is proven by `pnpm test:e2e`, so this
changes nothing in the code.

**On Railway**, on both the `api` and `worker` services:

```
WEB_URL=https://melatickets.com
DASHBOARD_URL=https://app.melatickets.com
DOOR_URL=https://door.melatickets.com
```

The API uses these three for CORS, for the `OriginGuard`'s CSRF check, for Better Auth's trusted
origins and sign-in redirects, and for every link in every email. A stale value here does not fail
at boot: it fails later, as a 403 on a form submission or a link in a buyer's inbox pointing at
`*.vercel.app`.

**This is a switch, not an overlap.** The API trusts exactly these three origins, so the moment it
trusts the new hostnames the old `*.vercel.app` ones start answering **403 `INVALID_ORIGIN`** —
which the dashboard renders as *"We couldn't reach the server. Check your connection"*, a message
that reads like the API is down when it is perfectly healthy. Tell whoever is testing which URL to
use, before you change it. The one-line test, which needs no real account (nobody has a password,
ADR 0015; the cookie is a dummy, there so Better Auth checks the origin as for a signed-in browser):

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<api host>/v1/auth/sign-in/email-otp \
  -H 'Content-Type: application/json' -H 'Origin: https://app.melatickets.com' \
  -H 'Cookie: better-auth.session_token=probe' -d '{"email":"probe@example.com","otp":"000000"}'
```

**400 `INVALID_OTP` means the origin is trusted** and auth rejected the made-up code. **403
`INVALID_ORIGIN` means it is not.**

Changing any variable on Railway triggers a deployment by itself, so `serviceInstanceRedeploy` will
refuse with *"Cannot redeploy yet"* — that is the redeploy you wanted already running, not an
error.

`STRIPE_WALLET_DOMAIN` needs nothing. It defaults to `WEB_URL`'s host, and the account refresh
registers it on each connected account within the hour.

**Redeploy all five services**, because Next.js reads `API_URL` at build time and the Vercel
projects will not pick it up otherwise.

**Proof:** sign in at `app.melatickets.com`, reload, and stay signed in. Then open an event's public
page from the dashboard and land on `melatickets.com`.

## 5. Email that reaches a stranger

This is the step that turns a demo into a product. Until it is done Resend delivers only to the
address your Resend account was created with, so a real buyer gets no ticket.

Resend → **Domains** → **Add Domain** → `mail.melatickets.com`.

**Send from the subdomain, not the apex.** A bounce or a spam complaint damages the reputation of
the domain that sent it, and keeping that off `melatickets.com` means a bad week for marketing mail
can never stop a ticket arriving.

**The domain is created in `eu-west-1`**, Resend's Irish region, because the buyers are UK-first and
a ticket email carries a name and an address: keeping delivery inside the EU is one less thing for
the privacy notice to explain.

Resend generated four records for it — DKIM, SPF as both an `MX` and a `TXT`, and a `CNAME` — all
four in the table at the top of this file. **Do not proxy the `CNAME`s**, and copy the DKIM value
rather than retyping 392 characters. The `MX` on `send.mail` does not conflict with mail on the apex,
because it applies only to that subdomain.

Then add DMARC yourself, which Resend does not generate:

| Type | Name | Value |
|---|---|---|
| `TXT` | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@melatickets.com` |

Start at `p=none` and read the reports. Tighten to `p=quarantine` only once they are clean —
publishing a policy your own mail fails is how you make every ticket email disappear silently.

Then set, on both Railway services:

```
EMAIL_FROM=tickets@mail.melatickets.com
EMAIL_FROM_NAME=Mela
```

Production refuses to boot while `EMAIL_FROM` is on a reserved domain such as the default
`hello@mela.local` (decision 386), so a successful boot is itself part of the proof.

**Proof:** buy a ticket as a stranger. Use an address that is not your Resend account's, and read
the confirmation in **Gmail, Outlook and Apple Mail** — none of the three has ever been tried, and
they render differently (doc 20).

## 6. A mailbox to reply to

Four settings want an address a person actually reads. Cloudflare **Email Routing** forwards them to
your own inbox for free, and needs no mail host.

Cloudflare → the `melatickets.com` zone → **Email** → **Email Routing** → **Get started**. It adds
its own `MX` and `TXT` records to the apex; accept them. They do not clash with step 5, which is on
`mail.`.

**Cloudflare keeps two separate lists, and getting them the wrong way round is a silent deadlock.**

| List | What belongs in it |
|---|---|
| **Destination addresses** | Inboxes you already own *somewhere else* — a Gmail account. Account-wide, each needs verifying |
| **Routing rules** | The `@melatickets.com` addresses that receive, each pointing at a verified destination |

Putting `support@melatickets.com` in **Destinations** cannot work: Cloudflare emails a verification
link *to that address*, nothing receives there because no rule exists yet, and it sits on **Pending**
forever. The Overview page shows the shape of the mistake — *Destination addresses 3, Routing
rules 0*.

So: add **your own inbox** as the destination first. **The account's own email address verifies
instantly**, with no link to click. Then create one routing rule per address — `support`, `privacy`
and `dmarc` — each **Send to an email** at that destination. A rule's destination picker only offers
*verified* destinations, which is the same fact seen from the other side.

**Leave the catch-all rule on Drop and Disabled.** Enabling it forwards every made-up address at the
domain to you, and a public ticketing domain attracts exactly that.

**Then delete any `@melatickets.com` entries left in Destinations.** Not merely untidy: once the
rules exist those verification emails *do* arrive, and clicking one makes `support@melatickets.com`
a valid destination as well as a valid rule, which is how a mail loop starts.

**Proof, and this tests the whole chain rather than half of it:** send through Resend *from* the
verified domain *to* the routed address.

```bash
curl -s -X POST https://api.resend.com/emails -H "Authorization: Bearer $RESEND_API_KEY" \
  -H 'Content-Type: application/json' -d '{
    "from": "Mela <tickets@mail.melatickets.com>",
    "to": ["support@melatickets.com"],
    "subject": "end-to-end mail test",
    "text": "proves the sending domain, the MX and the forwarding at once"
  }'
```

Then `GET https://api.resend.com/emails/<id>` until `last_event` reads **`delivered`** — that is
Cloudflare's MX accepting the message, the hop that proves routing exists. The final forward to your
inbox is the one part only you can confirm. Cloudflare's **Activity log** shows it too, but lags
about two minutes, so an empty log straight after sending means nothing.

Then set, on both Railway services:

```
SUPPORT_EMAIL=support@melatickets.com
EMAIL_REPLY_TO=support@melatickets.com
```

and on the Vercel **web** project:

```
LEGAL_CONTACT_EMAIL=support@melatickets.com
LEGAL_PRIVACY_EMAIL=privacy@melatickets.com
```

`SUPPORT_EMAIL` is what unblocks the four platform emails that currently queue a notice and drop it
with a log line: suspending an organisation, taking an event down, disabling an account and
resetting two-step verification (decision 330). Each of those tells somebody something of theirs has
stopped working, and one with nowhere to reply is worse than no email at all, which is why it was
built behind this setting.

The two `LEGAL_` values have defaults, and a default is not good enough here: the privacy page says
"Email ... about anything on this page", so an unset value publishes an address on a domain you do
not own. Set them.

**The legal pages still name no company.** `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_DETAILS` wait on
the trading entity, which is a separate launch blocker in doc 16, and the pages show nothing where
the details belong until they are set.

## 7. The .co.uk — deferred to launch

**Not done, on purpose.** `melatickets.co.uk` is not registered: the `.com` carries everything, and
the owner's call was to buy the `.co.uk` at launch rather than hold it through the trademark
question. Doc 20 tracks it. Nothing above or below depends on this step.

When it is bought: nothing is hosted on it. It exists so nobody else sells tickets under the name in
your home market, and so a typed `.co.uk` finds you.

A redirect rule only runs on proxied traffic, so the zone needs a record to match against even
though no server exists. Cloudflare's own documentation gives the shape: `192.0.2.1`, from the
RFC 5737 documentation range, which exists to be unreachable.

| Type | Name | Value | Proxy |
|---|---|---|---|
| `A` | `@` | `192.0.2.1` | **Proxied** — the orange cloud |
| `A` | `www` | `192.0.2.1` | **Proxied** |

This is the only place in this runbook that is proxied, and it is proxied *because* nothing is
there: Cloudflare answers the request itself and never looks for an origin.

Then the `melatickets.co.uk` zone → **Rules** → **Redirect Rules** → **Create rule**:

- **When incoming requests match**, wildcard pattern, Request URL `http*://*melatickets.co.uk/*`
- **Then**, Target URL `https://melatickets.com/${2}`, status **301**, **Preserve query string** on

`${2}` is the third wildcard — the path — so a link keeps its path and its query across the
redirect. The pattern covers `www` and any other subdomain in one rule.

**Proof:** `curl -I https://melatickets.co.uk/o/riverside` answers 301 to the `.com`.

## 8. What the domain unlocks elsewhere

| | What to do |
|---|---|
| **Google sign-in** | In the Google Cloud console, create the `Mela production` client with `https://app.melatickets.com` as the origin and `https://api.melatickets.com/v1/auth/callback/google` as the redirect URI, then **Publish app** under Audience. Google wants the privacy and terms links on Branding first, and they now exist |
| **Apple sign-in** | Needs the Apple Developer Program, £79 a year. The Services ID's domain is `api.melatickets.com`, with no `https://`. It has never run, because Apple only returns to HTTPS on a registered domain (doc 17) |
| **Apple Pay and Google Pay** | Nothing to do. The API registers `WEB_URL`'s host on each connected account at the next refresh and saves it in `payment_account.wallet_domain`. If Stripe shows Apple Pay inactive, download its association file from the account's **Payment method domains** page, save it as `apps/web/public/.well-known/apple-developer-merchantid-domain-association`, and deploy (decision 250) |
| **Turnstile** | Cloudflare Turnstile is built and switched off (decision 331). The site is now on Cloudflare, so a widget and its two keys are a few clicks, and nothing currently proves a buyer is a person |

## 9. Proof the whole thing works

In order. Each one has failed for somebody for a reason this runbook explains.

1. `dig +short NS melatickets.com` → two Cloudflare nameservers.
2. All four app addresses answer 200 over HTTPS, with a valid certificate.
3. `curl https://api.melatickets.com/health/ready` → 200, `database: up`, `redis: up`, a worker
   heartbeat, and the right `version`.
4. Sign in at `app.melatickets.com`, reload, still signed in.
5. A form submission in the dashboard succeeds — that is `OriginGuard` accepting the new origin.
6. An event cover renders on both the storefront and the dashboard. Two different Content Security
   Policies, and the dashboard's needs `STORAGE_PUBLIC_URL` and `STORAGE_ENDPOINT` both set.
7. Resend shows `mail.melatickets.com` **verified**.
8. A full paid checkout as a stranger, on an address that is not your Resend account's, and the
   ticket arrives. Read it in Gmail, Outlook and Apple Mail.
9. Scan that ticket in the door app at `door.melatickets.com`, on a phone, over HTTPS.
10. `BUYERS=100 CAPACITY=1 pnpm load:oversell` against the deployed API: exactly one sale.

## What this does not fix

- **One sign-in does not cover `app.` and `door.`.** Each app's cookie is first-party to its own
  origin, by the proxy's design, so door staff sign in to the door app separately. Now that the apps
  share a parent domain, Better Auth's `crossSubDomainCookies` would make one session cover both —
  doc 20 lists it as deliberately not wired up, and it is a code change with tests, not a setting
  here.
- **The name is not cleared.** Owning `melatickets.com` is not a trademark, and doc 16 still marks
  clearance for "Mela" in classes 35, 41 and 42 as a launch blocker: the word is an ordinary noun
  for a gathering, which is exactly what makes a weak mark. A domain is cheap insurance against
  losing the name while that is settled, and it is not the clearance.
- **The repository stays private** until the name is settled (decision 383).
