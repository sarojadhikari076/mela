# 07. Critical Flows

These flows are where ticketing systems fail. Each must have tests before it has a UI.

## 1. Pricing

`packages/pricing` is a pure, versioned library with no I/O. Both the API and the browser use it, but only the API's result is trusted.

Calculation order:

1. Sum unit price × quantity.
2. Apply discounts.
3. Calculate the platform fee, with its percentage, fixed part and cap.
4. If the fee is passed on, add it to the buyer's price.
5. Work out VAT portions for reporting.
6. If the buyer chose SMS and the order isn't free, add the message fee to the total and to Mela's fee (decision 453).
7. Round each step explicitly, to the minor unit.

The storefront shows the **all-in price** per ticket from the first view. A breakdown can appear on request, but always alongside the total.

The fee is charged per ticket, and free tickets pay none. An absorbed fee stops at the ticket price, because Stripe refuses an application fee above the charge. Prices include VAT, and the VAT figure is the portion inside the subtotal. The rate is the organisation's VAT setting, which is 0 until a VAT number is saved, and each order keeps the rate it was sold at. Whether one rate suits every item, and how the platform fee is treated, are still open in doc 16.

A choice's price change is added to the item's unit price before step 1, so fees are worked out on the total. Only per-item options can have one. A free ticket with a paid choice therefore pays a fee, because it's no longer free.

A discount comes off each ticket, not the order, and stops at the ticket's price. Every ticket then stays a whole amount, with its own fee and an exact amount to refund. A ticket made free pays no fee. `subtotal_minor` stays the amount before discounts.

Property-based tests with fast-check prove invariants, such as: the total is never negative, and the parts always sum to the total.

### Redeeming a promo code

A use is reserved like a hold, and one use is one order:

```sql
UPDATE promo_code SET used = used + 1
WHERE id = $id AND is_active AND (max_uses IS NULL OR used < max_uses);
-- 0 rows affected means it's not valid
```

That update locks the code's row, so the per-customer count that follows in the same transaction runs one at a time. `promo_code_uses_within_limit` is the final guard. A use is `HELD` until `PromoRedemptionsService.confirm`, or given back by `release`, or by `hold.expired` when a checkout is abandoned. While a payment is still open on a lapsed checkout the use stays held, because that payment can still finish the order: reconciliation gives it back when it cancels the abandoned payment, and a late payment that can't become an order gives it back when it is refunded (decision 620). Buyers get one answer for every refusal, so guessing teaches them nothing. The route is rate-limited (doc 09), and `discount` only reaches the `ticketTypeIds` it's given back, which leave out anything already free.

The checkout keeps the code's terms when it's applied, so a later edit can't change this buyer's price. If a payment has started, it's cancelled before the price changes, and the change is refused with `PAYMENT_IN_PROGRESS` if the money is already moving. A code applied before the email is known holds a stand-in hash, and the per-customer limit is checked when the email arrives. Over the limit, the details stay saved and the code is removed. A late payment whose use went back (on a checkout from before decision 620) takes it again if there's room, and a full code can't stop the order. A buyer who cancels a checkout cancels its open payment first, and once the money is moving the cancel is refused with `PAYMENT_IN_PROGRESS`, so leaving a checkout can never free a code's use for a payment that later lands.

## 2. Holding inventory

A hold is a server-side promise that capacity is reserved for a limited time.

```sql
UPDATE inventory_pool
SET held = held + $quantity
WHERE id = $pool_id
  AND held + sold + $quantity <= capacity;
-- 0 rows affected means sold out
```

This single conditional update is atomic, with no read-then-write gap. The CHECK constraint is the final guard if application code is ever wrong.

**Rules**

- Lock pools in a stable order, sorted by id, so two checkouts cannot deadlock.
- All pools in a basket succeed together in one transaction, or none do.
- A hold lasts 15 minutes and is enforced by the server. The countdown in the browser is only a display.
- A sweeper job releases expired holds every 30 seconds, 500 to a transaction and batch after batch until none is due or 20 seconds have passed.
- The number of open, unexpired checkouts is limited to three per device and ten per address, so capacity can't be hoarded (doc 14, decision 308). What counts as a device is a key the browser keeps; a script that clears it looks like a new device, which is what the address limit and a bot check are for. **The bot check isn't built** (doc 20).
- A choice with stock adds its dedicated pool to the basket, so a size or wheelchair space is held in the same transaction as the ticket.
- A partial unique index allows one active hold per checkout and pool, so a repeated request can't hold capacity twice.
- Overlapping sweepers claim holds with `FOR UPDATE SKIP LOCKED`, so capacity is only returned once. Each expiry writes `hold.expired` to the outbox in the same transaction.

### Hall holds at a venue

A palace's booking holds a hall for days, not minutes, and is a different flow from a ticket hold
(doc 22, decisions 691 to 695):

- The database is the guard: holding writes a `hall_block` for each physical hall the booking
  stands in, and `hall_block_no_overlap` refuses an overlap with any unreleased block. Nothing
  checks first. Two people holding one hall part at one time get one hold and one 409 `SLOT_TAKEN`,
  proved in `apps/api/test/bookings.test.ts`.
- A hold lasts the venue's `hold_days` from when it was taken. A worker job, `lapse-booking-holds`,
  lapses holds past `held_until` every minute, each in its own transaction under the booking's
  lock; a read treats such a hold as free at once, and a new hold releases a lapsed one in its way.
  Nothing revives a lapsed hold, not a quote, a change or money: every step asks `stillStands` and
  refuses with `HOLD_LAPSED`, and the cashier holds the hall again first (decision 1056).
- Moving a hold releases the old blocks and writes the new ones in one transaction.
- A step that frees a slot marks every waiting entry whose slot is now wholly free, in the same
  transaction, and calls `WaitlistNotices`.
- A quote (P1e) is priced by `priceQuote` for a held booking and accepted by the family with an
  SMS code to the booking's number; the booking keeps a copy of the quote and the terms. HELD →
  CONFIRMED is `BookingConfirmations.confirmIfAdvanceCovered`, which P1f's payment recording calls
  inside the payment's own transaction (decisions 699 to 703).

### The family's page

A palace family reaches their own booking with no account (doc 22, P2a; decisions 922 to 925):

1. **The link.** The venue shares `/ne/f/<booking>` from the booking's details into WhatsApp or
   Viber, once the hall is held. It opens nothing by itself.
2. **The code.** The page asks for a mobile. `POST /v1/family/codes` reads it as Find my tickets
   does (`LookupContacts`) and queues `family_code.requested`, answering 202 either way. The worker
   texts a code with `LookupCodeIssuer` under the `family` purpose only if the number is the
   host's (`booking.family_phone`) or a live delegate's on a booking held, confirmed, completed or
   cancelled, at a venue whose SMS is on and whose daily texts aren't 0 (decision 738), within the
   number's caps and Mela's ceiling (decisions 803 and 814).
3. **The proof.** `POST /v1/family/sessions` spends the code with `LookupCodeVerifier` and answers
   a signed token for the number, `<ends>.<digits>.<tag>`, good for seven days. The browser keeps
   it in local storage and sends it as `x-family-token`.
4. **Every request** reads the number back from the token, finds the booked functions it is live
   on (as host, the booking's number, or co-host, a delegate the host added; the database keeps
   both as member rows, decision 1112), enters the booking's venue, and decides access with
   `familyAccessOf` from that row (decision 1118), while the booking is the family's. Not reached
   is 404, so a delegate the host removed, or a number the venue corrected, is out at once,
   whatever the token says.
5. **Delegates** are the host's to add, change and remove, one change at a time under an advisory
   lock keyed by the booking, so two adds can't pass the limit of ten.

### A family's guests

Doc 22, P2b (decisions 926 to 929), on the family's page:

1. **Households.** The host or a delegate with `GUESTS` adds each: a name, how many it invites, and
   a mobile if they have one. Each change is one transaction under an advisory lock keyed by the
   booking, so two adds can't pass 600 together.
2. **Links.** Each household has `/ne/i/<household>#<key>`, the key a 96-bit HMAC of its id under
   `household-invite`. The family sends it from their phone (WhatsApp, Viber, Copy), or texts it:
   `BookingMessages`, purpose `INVITE`, key `invite:<household>:<number>`, on the venue's plan and
   behind its approval and limits, so a second press sends nothing.
3. **Answers.** The household's link opens its invitation with no code; `PUT
   /v1/household-invitations/:id/rsvp` takes a count from 0 to those invited while the booking is
   held or confirmed and today, in Nepal, is on or before the guarantee deadline
   (`guaranteeDeadline`: the terms' days before the function, decision 706's rule).
4. **The headcount** is the sum of the answers, with those yet to answer and how many they
   invite. The family's page shows it to every reader; the venue reads only it, from
   `GET venue/bookings/:id/headcount`.

### Household passes

Doc 22, P2c (decisions 930 to 936):

1. **The function's event.** The first time a confirmed booking needs a pass, `hosts` makes a
   private, unlisted event in the venue's organisation through `events` and `catalog`: one
   occurrence on the booking's day and shift, in Nepal's time, and one free `STAFF_ONLY` ticket,
   "Household pass", published by its transition alone. `function_event` names it, and
   `event.is_function` keeps it out of the plan's live and total events (decision 936). Two
   requests making it at once both make one; the first named stands, and the other is unpublished
   and archived.
2. **A pass** is a guest order (decision 235) with one ticket named "Household" and a readable
   code, never the household, and `admits` set to those it invites. It is issued when a household
   says some are coming to a confirmed booking, when the worker follows the booking's confirmation
   (step 6), and, if still due, when the household opens its link (decision 935).
   `household.pass_order_id` is set only where empty, so a pass made by a lost race is revoked.
   Changing who a household invites changes its pass's `admits`; removing the household revokes
   its pass unless it was used. Issuing on an answer is best effort: the answer stands without it.
3. **At the door** the pass is any ticket: its signed QR, the manifest (with `admits`, and no
   household's name) and the offline vault. The door app knows a pass from its manifest and asks
   "how many?" before sending, all of them by default; the scan carries `people`. Online, more than
   `admits` is refused; offline, a sync clamps it. `one_admission_per_ticket` holds as for any
   ticket, so two doors racing a pass get one admission and an offline merge flags the other.
4. **Late arrivals.** A pass already in, scanned again, is `ALREADY_ADMITTED` with its admission's
   scan and people, and the door offers "Let more in": `POST .../checkin/scans/:scanId/people`,
   one conditional `UPDATE` that can't pass `admits` (409 `PASS_FULL`), online only.
5. **Arrivals** are `people` summed over the function's live admissions, read by the family's
   headcount and the venue's as `arrived`, counted across the organisation so a manager not
   assigned to the function's event sees the same number.
6. **The function follows its booking** (decision 934). `BookingSteps.record` writes
   `booking.changed` (`{organizationId, bookingId, change}`) in the transaction of every step
   that confirms, moves (with or without a new quote), renames or cancels a booking. The worker's
   `FunctionFollower` reads the booking through `FamilyBookings` and `FunctionPasses.follow`
   makes the function match it: confirmed, the event's name, hall, start and end set from the
   booking where they differ (`EventsService.update`), and every pass still due issued;
   cancelled, every pass not yet used revoked, so it scans as `VOID`, and the event unpublished
   and archived, so no door lists it. It compares rather than applies the change, so a repeat,
   late or out-of-order event changes nothing; a failure throws and the outbox's queue retries it.

### The gift table, with no signal

Moment 5's ledger is written at a hall whose signal fails at the busiest hour (doc 22, P2d;
decisions 952 and 953). On the writer's own phone, at `/ne/f/<booking>/table`:

1. **Opening.** With signal, the page asks Mela for the booking, which decides afresh whether this
   number may write here (`GIFT_TABLE` or `GIFTS`, on a confirmed or completed function), and
   keeps the function's name and day in the table's book in the phone's vault. The family pages'
   service worker, registered by the table for `/<language>/f/` alone, caches the page and its
   files, never `/v1`. With no signal, the page opens from the vault for twelve hours from Mela's
   last answer, and only for the number whose proof wrote it.
2. **Writing.** Each envelope becomes an entry under a key the phone makes, sealed into the vault
   (`mela-gifts`, a non-extractable AES-GCM key made on the phone) before anything is sent.
3. **Sending.** What hasn't been acknowledged goes as one ordered send of up to 50 writes and
   strikes, at once with signal and on the door's retry schedule without (1, 2, 4, 8, then every
   15 seconds, and at once when the phone comes back online). The API applies them in order under
   the function's own advisory lock: a write whose key exists is done, a strike of an entry
   already struck is done, and a strike of someone else's entry by a writer without `GIFTS` is
   `REFUSED`. The phone marks each from the answer, so a lost answer just sends the same again.
4. **Stopping.** No signal keeps trying. A proof that has run out keeps the gifts and asks for a
   code; Mela refusing the table (the host took the permission back, or cancelled) keeps them
   listed on the phone until the writer signs out. Another number's proof can't send them.
5. **Signing out** deletes the vault and its key, sent or not, after saying how many weren't sent.

## Image upload

1. The dashboard asks `POST .../images` for an upload address, stating the kind, type and size.
2. The browser sends the file straight to the private uploads bucket. The API never handles the upload itself, so no multipart route exists (doc 16). The address signs the type and length, and lasts 5 minutes.
3. `POST .../images/:id/complete` reads the file, checks what it really is, re-encodes it to WebP at the size for its kind, writes it to the public bucket and deletes the original. Metadata, including location, doesn't survive. Repeating the call is safe.
4. A file that fails is deleted with its row.
5. Artwork is set with `PUT .../artwork`, and a ticket names its image in its normal save.

Only JPEG, PNG and WebP are accepted, up to 10 MB and 50 megapixels. SVG can carry scripts, and GIF would lose its animation.

## 3. Checkout

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as Postgres
  participant S as Stripe
  B->>A: POST /checkouts (items, idempotency key)
  A->>D: Validate, place holds, save quote
  A-->>B: checkout id, price, expiry
  B->>A: PATCH details and whole-order answers
  A-->>B: Updated quote
  B->>A: POST or DELETE /checkouts/:id/promo-code, at any step
  A-->>B: Updated quote
  B->>A: POST /checkouts/:id/payment
  A->>S: Create PaymentIntent on connected account
  A-->>B: client secret
  B->>S: Confirm with Payment Element
  S-->>A: payment_intent.succeeded webhook
  A->>D: One transaction: hold to sold, create order, tickets, outbox
  A-->>B: Order confirmed
```

**Payments go through a provider seam** (decision 434). The checkout's currency decides which providers are offered (`PaymentProviders.offered`: Stripe for pounds and Australian dollars, Khalti and eSewa for rupees where each is set up), the buyer chooses among them (`POST /checkouts/:id/payment` with `{ provider }`, the first if left out), and the provider says who would be paid (`payee`) and starts the payment. The checkout keeps the provider, its reference and the account, and the order copies them, so confirming, reconciling, cancelling and refunding all ask the provider and account the payment was made through. Starting answers with a `confirmation` per provider: for Stripe, the publishable key, the organiser's account and the client secret below. A provider with no webhook is heard of through the confirmation page and reconciliation, which already ask it directly.

**Khalti, for rupees** (decision 436). Mela collects, so the payee has no account. Starting a payment calls Khalti's `initiate` with the checkout's own page as `return_url`, and answers with Khalti's `payment_url`; the buyer pays there and comes back with `?pidx&status`, which only decides what the page shows while it asks the API. The API's `lookup` is the only answer trusted, and only `Completed` is paid. Khalti has no webhook, so the confirmation page and reconciliation, five minutes on, are how a payment is heard of. Khalti can't cancel a payment link, which lives for 60 minutes, so a checkout keeps its open link in `checkout.payment_url`: Pay again goes back to it, a new link replaces it only once Khalti says it expired or was cancelled, and a promo change waits until then. A paid checkout that can't become an order is refunded whole through Khalti's refund API, which can't refund a transaction twice. An organiser can't refund a Khalti order yet: rupee refunds come with payouts.

**eSewa, for rupees** (decision 437). The buyer picks Khalti or eSewa on the payment step, and nothing is asked of either until they do. Mela collects. Starting an eSewa payment sends nothing to eSewa: the API signs a form for the server's total, and the buyer's browser posts it to eSewa's page, which sends them back with `?data=` when paid or to `?payment=failed` when not. eSewa's status check, by the transaction id and its exact total, is the only answer trusted, and only `COMPLETE` is paid; the id carries the total, because a stored payment keeps only the reference. eSewa takes each id once and keeps a posted, unpaid payment `PENDING`, so while one is, no other payment starts on that checkout, through either wallet (`PAYMENT_STILL_OPEN`), and a promo change waits too. Changing wallet lets the first payment go only once its provider says it can never be paid. eSewa has no refund call: a paid checkout that can't become an order is closed as refunded, the buyer is told the money is on its way back, and `SUPPORT_EMAIL` is asked to send it from eSewa's merchant portal.

**The webhook decides the outcome, never the browser redirect.** The confirmation page polls order status and shows "confirming" until the webhook lands.

**Edge cases**

| Case | Handling |
|---|---|
| Hold expires during payment | Starting payment extends the hold once by 10 minutes. `hold` then has `CONVERTED` as its final state |
| Hold expires before the buyer pays | The page asks the server when its timer reaches zero, then offers "Hold them again": the lines the tab sent are sent to `POST /checkouts` again under a fresh client key, held and priced afresh or refused like any basket, and the saved details follow by `PATCH` (decision 865) |
| Event stops selling during checkout | Starting payment checks the event is still `PUBLISHED` and refuses with `TICKETS_UNAVAILABLE` before anything reaches Stripe, for free orders too (decision 417) |
| Payment succeeds after hold expired | Try to re-acquire capacity. If it fails, refund automatically and tell the buyer |
| Promo code applied in one tab while another starts payment | `savePromo` refuses once a payment is attached and starts a new `payment_attempt`; a payment is saved only under the attempt it was priced at. The code change loses with `PAYMENT_IN_PROGRESS`, or the payment is cancelled at Stripe and answers `CHECKOUT_CHANGED` (decision 419) |
| Payment succeeds for a different amount than the checkout | Refunded in full and the checkout marked `REFUNDED`, with the buyer told what they paid. Logged as an error, because the fence above should make it impossible |
| Payment already refunded at Stripe, checkout not marked | Any refund on the charge means no order. The checkout is marked and the buyer told; nothing is refunded twice. This is what a crash between refunding a late payment and recording it leaves |
| A late payment fails for capacity while a parallel call completes it | The refund claims the checkout (`REFUNDING`) before any money moves, and only an unfinished checkout can be claimed, so whichever call writes first wins: the order stands and nothing goes back, or the refund goes ahead and no order can be written. A crash after the claim leaves `REFUNDING`, which reconciliation finishes (decision 732) |
| Double click on pay | Idempotency key returns the same result |
| Webhook arrives twice | `webhook_event` uniqueness turns the replay into a no-op |
| Webhook arrives out of order | Handlers fetch the current object from Stripe and act on that state |
| Webhook endpoint is down | Stripe retries. The reconciliation job also asks Stripe about every payment with no order, after 5 minutes |
| Tab is closed after paying | The webhook completes the order. Tickets arrive by email anyway |

## 4. Stripe Connect model

**Decision: Accounts v2 with direct charges and an application fee.**

Stripe describes [direct charges as best suited to SaaS platforms](https://docs.stripe.com/connect/charges). The organiser is the seller, the payment lands in their balance, and refunds and chargebacks reduce their balance. The platform earns through `application_fee_amount`. Stripe notes that direct charges are not recommended for legacy Express and Custom accounts, so use Accounts v2.

```ts
await stripe.paymentIntents.create(
  {
    amount: order.totalMinor,
    currency: 'gbp',
    application_fee_amount: order.platformFeeMinor,
    automatic_payment_methods: { enabled: true },
    metadata: { checkoutId },
  },
  { stripeAccount: organization.stripeAccountId, idempotencyKey },
);
```

**Consequences**

- Organisers need a Stripe account and full onboarding before selling.
- Stripe statements show the organiser, which is right because they are the seller.
- Customers and saved cards live on the connected account.
- Organisers manage their own disputes, supported by evidence export from Mela.
- Webhooks use a Connect endpoint and carry the `account` id. The handler must verify it matches the expected organization.

Accounts are created with `dashboard: 'full'`, in the country that pays out the organisation's own currency and settling in it (`stripeRegion`: GB and GBP for pounds, AU and AUD for Australian dollars, decision 433), and Stripe collecting fees and carrying losses, with `card_payments` requested. An account is Active only when `card_payments` and `stripe_balance.payouts` are both active. Thin `v2.core.account` events carry no data, so the worker fetches the account each time. Publishing anything paid needs an Active account, and an event in a currency Stripe pays out: an organisation in rupees has no account to open, and a paid rupee event waits for Nepal's wallets even on an account opened in pounds. Checkout checks again when a paid checkout is created and before payment, because an account can be restricted after publishing. An account closed by the organiser, or one that removes Mela, reads Disconnected for good, and connecting again makes a new account (doc 14, decision 277).

Confirm these settings against real Stripe, and Stripe Tax requirements, during Phase 1.

## 5. Issuing tickets

Payment confirmation writes `order.paid` to the outbox. A worker then:

1. Generates a signed QR credential per ticket.
2. Renders the PDF.
3. Sends confirmation emails, and attendee emails if requested.
4. Updates read models.

**QR format**

```
tp1.<ticket_id>.<key_id>.<ed25519_signature>
```

Signing lets the scanner verify a ticket offline. Each event's key is derived with HKDF from the ticket key the credential names, the event id and the key id, so no private key is stored. Ticket keys come from `TICKET_SIGNING_KEYS` by id and `TICKET_SIGNING_KEY_ID` names the one new tickets take, so a key can be rotated and retired; with no list the one key is `k1`, `TICKET_SIGNING_SECRET` (decision 1060). The signature is high-entropy, so ticket codes cannot be guessed.

Short manual codes are stored separately and looked up online, for damaged screens or printed lists.

**Anti-screenshot option:** the web ticket can show a QR that rotates with a time-based token. It needs a network at the gate, so it stays optional per event.

### Tickets by phone

Phase N's slice 8 (decisions 447 to 455). **8a is built and reworked**: SMS for every event and
every buyer whose number Mela can text, paid for by the buyer, plus share buttons; **8b**, finding
tickets and my data by a proved number, is built with it; 8c is WhatsApp and Viber, once the
accounts exist, paid for by the buyer the same way.

**The buyer chooses, and pays** (decision 453). Every event offers SMS; organisers have no setting
and pay nothing. On the details step the phone field has a country (it starts as the event
currency's own country: Nepal for rupees, the UK for pounds, Australia for dollars) and, when Mela
can text that number, offers **Send my tickets by SMS · Rs 10**. Ticking it offers **Text me a
code**. Email becomes optional once the number is proved. The fee joins the order: one line,
**SMS delivery**, beside the booking fee. It is offered only when there is something to pay
anyway, because a free order has no payment to add it to and no wallet or card takes a payment as
small as one text; a free order is email only, and a promo code that makes an order free drops the
SMS choice and asks for an email again. Starting a payment refuses `CONTACT_REQUIRED` while the
checkout has neither an email nor a number proved on a channel it is offered; the browser's form is
never the guard. A postcode is asked for only on a UK address (decision 450).

**The fee** is one amount per order, not per text, so the buyer knows it before choosing: the
event currency's price for a number in that currency's own country, or a higher one for a number
abroad, from `messageFeeFor` in `@mela/pricing` (stand-ins until the gateways' quotes, doc 20):

| Currency | Number at home | Number abroad |
|---|---|---|
| NPR | Rs 10 (Nepal) | Rs 50 |
| GBP | 25p (UK) | 40p |
| AUD | A$0.40 (Australia) | A$0.70 |

It covers the order's code texts and its tickets text. It is **part of Mela's fee**: the price
calculation adds it to the total and to `platform_fee_minor`, and the order keeps it apart in
`message_fee_minor` so a receipt can show it. So Stripe takes it in the application fee, a rupee
payout (slice 10) never includes it, the organiser's net is unchanged, and a refund treats it as
the booking fee is treated: a full refund with fees gives it back, and anything less keeps it. A
code sent for a checkout nobody finished, and an organiser's resend, are Mela's own cost.

**Which numbers** (decision 454). A mobile in one of the countries Mela texts,
`SMS_COUNTRIES` in `@mela/contracts`: Nepal through **Sparrow SMS**, and the UK, Ireland, the US,
Canada, Australia and New Zealand through **Twilio**. Each was chosen for a price under the fee and
no sender registration Mela lacks; more join as each is checked (doc 16). The browser sends the
country and the number as typed, and the API reads them with libphonenumber-js's mobile rules,
which are too large for the storefront's budget (doc 11): a valid mobile in a listed country is
stored as E.164 (`+9779812345678`), and anything else is refused with `PHONE_NOT_TEXTABLE` on the
field. So nobody can make Mela text a landline, a premium number or a country it can't price.

**Why the number is proved first.** A mistyped number sends someone else's tickets, and the
buyer's name, to a stranger, and the number is the key to the buyer's orders (8b). So:

| Rule | Value |
|---|---|
| Code | 6 digits, typed on a number pad (`inputmode="numeric"`, `autocomplete="one-time-code"`) |
| Lives | 10 minutes, 5 attempts, spent before it is compared, as `LookupCodeVerifier` does |
| Bound to | The checkout and the number, hashed with purpose `checkout-phone`. A changed number is unverified, in the same statement that saves it |
| Sends | 3 per checkout, at least 60 seconds apart; 5 an hour per number across checkouts; the public limit per address on top |
| Numbers | Mobiles in `SMS_COUNTRIES` only |
| Ceiling | `SMS_DAILY_LIMIT` codes a day across Mela. Past it a code is refused with `SMS_UNAVAILABLE`, the buyer is told to use email, and Sentry alerts. Ticket messages are bounded by orders and are exempt |

The checkout keeps `phone_channel` and `phone_verified_at`, and the order copies both, but only for
a number proved on a channel the checkout is offered.

**Sending the tickets.** `order.paid` issues the tickets as now; the handler then emails them when
the order has an address and texts them when it has a proved number and the SMS channel. Each SMS
is one row in `message`, written `PENDING` before the gateway is called and marked `SENT` or
`FAILED` after, with its gateway and its segments, so Mela can see what it spends. An order's first
`TICKETS` row is unique per channel (`message_order_tickets_once`), so a retried job finds it and
never sends again. If nothing reached the gateway (no connection, no credits, Mela's own setup)
the row is deleted and the job retries; if the gateway might have sent it (a timeout) the row stays
`PENDING` and the organiser can resend. An organiser's **Resend tickets** emails them if the order
has an address and texts them as a `RESEND`, at most three times an order. The timeline says
`TICKETS_TEXTED` or `TICKETS_TEXT_FAILED`, with the number.

**What the SMS says.** In the buyer's language (decision 441): English held to one SMS, 160
characters, and Nepali to two, 134, since Devanagari fits 70 to an SMS. A test holds every
template at its ceiling with the longest event name, which is shortened to fit:

```
Mela: 2 tickets for Dhun Live Night, Sat 6 Dec. Open them at the door:
melatickets.com/t/ML-ABC123/Xq3kP9fWm2LcRt7Z
```

The link is the tickets page in the buyer's language with a 16-character token in its fragment:
the first 96 bits of an HMAC of the order id under purpose `order-link` (`signOrderLink`). The
order API takes it as `x-order-token` beside the email's full one (`verifyOrder` tells them apart
by length), so the link needs no redirect, and like the email's it never reaches a server's logs.
`https://` is left off, because phones link a bare domain and it would take eight of the 160. The
code's SMS says only the code, the event and that it must not be shared.

**The gateways** sit behind `SmsSender` in `core/sms`, as `EmailSender` is for email, which picks
one by the number's country:

- **Sparrow** for `+977`: `POST https://api.sparrowsms.com/v2/sms/` with `token`, `from` (the
  registered sender), `to` (the 10-digit number) and `text`. A `200` means queued. `1007` and
  `1011` (an invalid receiver) fail the row with no retry; `1012` and `1013` (no credits) and
  `1001` to `1006` (Mela's own setup) retry and alert.
- **Twilio** for the rest: `POST https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json`,
  basic auth, with `To`, `Body`, and `MessagingServiceSid` when `TWILIO_FROM` starts `MG` or
  `From` otherwise. A `201` means queued. `21211`, `21612`, `21614` and `21610` (a number it can't
  or won't text) fail the row; `21408` (a country not enabled), an auth failure, `429` and `5xx`
  retry and alert. Its test credentials and magic numbers prove the refusals without sending.
- **Mailpit** wherever a country's gateway has no credentials, as locally and in tests: an email
  to `<number>@sms.localhost` tagged `sms`, so the owner sees every SMS and browser tests read codes
  as they read emailed ones. A deployment without a gateway's credentials doesn't offer SMS to that
  gateway's countries.

Every call has a 10-second timeout.

**Sharing.** Every order's tickets page, in any currency, gets **Send to WhatsApp**
(`https://wa.me/?text=`) and **Send to Viber** (`viber://forward?text=`), each opening the buyer's
own app with the link above, under a line saying anyone with the link can open the tickets. Mela
sends nothing and pays nothing for these.

**8b, by phone instead of email** (decision 455). Find my tickets and My data ask for an email or
a mobile, chosen by a switch above one field, and the mobile has its country beside it. The code
for a number is 6 digits by SMS; for an email it stays 6 letters and digits by email. Both are
held in `ticket_lookup` under a hash of whichever was given (`contact_hash`), and spent by
`LookupCodeVerifier` as before. **Only a number proved at checkout is a key**: an order or
checkout is found, exported or erased by phone only where `phone_verified_at` is set, so a number
someone mistyped opens nothing, and a number that opens nothing is never texted. These texts are
Mela's cost, and pass the same per-number and daily limits as checkout codes. Erasure by a number
pseudonymises everything that number was proved on, including the email beside it, because proving
the number at checkout proved that the person who typed both was its owner.

**8c, WhatsApp and Viber.** Through Sparrow's `ent-api` for Nepal and Twilio elsewhere, each with
a ticket template and a code template approved by Meta and Viber, on accounts that need the Nepal
company. The buyer pays for them as for SMS. There is no test mode, so it waits on the accounts as
slice 7 waits on ConnectIPS (decision 438).

## 6. Refunds and cancellations

| Action | Rules |
|---|---|
| Full refund | Refund everything left, void tickets, optionally return capacity |
| Partial, by ticket | Same, for chosen tickets and add-ons |
| Partial, by amount | Money only, tickets stay valid, capacity stays sold, and the fee stays |
| Platform fee | The organiser chooses per refund. "Refund the booking fee" adds each item's fee to the amount and sets `refund_application_fee`, so Stripe returns our fee in proportion |
| Cancel an order | Only from `PAID`. Voids tickets, optionally returns capacity, and moves no money. A refund is how money goes back |
| Event cancelled | An owner, admin or finance presses Refund everyone. A job refunds each order with its booking fee, cancels free ones, and shows progress, failures, a retry and a report |

Rules that apply throughout:

- Refund is a saga. With the order locked, write a `refund` row in `PENDING`, which reserves its money and items, and commit. Call Stripe, keyed on the refund's id. Then settle.
- Settling asks Stripe what happened, and only the first caller to move the row's status does anything. The request, the webhook (`refund.created`, `refund.updated`, `refund.failed`) and a sweep each minute can arrive in any order.
- Tickets void, capacity moves and the order's totals change on success, never before. Until then, what's reserved can't be chosen again.
- Stripe refusing a refund marks it `FAILED` with Stripe's words, and changes nothing else. An answer that never arrives leaves it `PENDING`, and the sweep sends it again with the same key.
- The sweep tries each pending refund by itself and takes the least recently tried first (`refund.swept_at`), so one it can't settle never holds up another. A refund Stripe has not acknowledged in 12 hours is marked `FAILED` and the organiser is told to try again: Stripe forgets an idempotency key after 24 hours, and sending it again past that would be a second refund. A permission error from Stripe, which is what a disconnected account answers, fails the refund at once (decision 416).
- A refund that fails after succeeding, when a bank turns it down, takes the money off the order. Tickets stay void, because their places may have been sold again.
- `platform_fee_refunded_minor` is read from Stripe's application fee each time, as a total, because Stripe works out a partial refund's share.
- An order with no payment through a provider can't be refunded. Cancel it instead.
- Until every ticket an order paid for has been issued, only an amount can be refunded: a full or chosen refund is refused with `TICKETS_NOT_ISSUED`. Before then there is nothing to void or put back on sale, and the worker would issue valid tickets after the money had gone back. The worker checks the order's status under the same row lock refunds and cancelling take, and issues nothing to an order that is no longer `PAID` or `PARTIALLY_REFUNDED` (decision 621).
- Refund everyone leaves guests alone: they belong to the guest list, which can't be cancelled from an order, so the run counts only paid orders and free sales.
- When a whole order goes back, by refund or cancelling, its promo use goes back too. A partial refund keeps the use.
- Refunds and cancelling need the Finance, Admin or Owner role, and they write to the audit log.
- A scanned ticket cannot be refunded or cancelled without an explicit override, `overrideScanned`. An amount touches no ticket, so it needs none, and a cancelled event's bulk refund overrides, because everyone is owed it.
- Capacity returns to the pool only when the organiser chooses to resell it.
- The buyer gets an email once a refund succeeds or an order is cancelled. Anyone the buyer sent one of those tickets to is told it no longer works, without the amount (doc 14, decision 258).
- A buyer refunded for paying after their hold ended is emailed once, because `CheckoutsRepository.markRefunded` only queues it when the status changes.
- Cancelling an event moves no money, because event managers can cancel and can't refund. On `event.cancelled`, the refunds module emails the owner, admins and finance what's owed, once, and the bell and the event's page show it until it's all returned (doc 14, decision 281).
- A `refund_run` is one per event, and a sweep every few seconds advances it. Each order takes the same path as a refund from the drawer, keyed on the run, attempt and order, so a crash can't refund twice. One order failing doesn't stop the rest. A run finishes when nothing is left to try and nothing is pending. A retry raises `attempt`, which tries only what's still owed.
- Orders paid some other way than through a provider are left out, and counted for a person to sort out.

### Refunds of rupee orders

Decision 465. An organiser refunds a rupee order as any other. When the refund is made, the
provider says whether its own call can send it (`sendsRefund`): Khalti sends only the whole of a
payment nothing has gone back from, after asking its lookup whether it already has; everything
else, part of a Khalti payment and every eSewa refund, is made `by_hand`, never submitted, and left
by the sweeper. Mela's staff send it from the wallet's merchant portal within seven days and mark it
in the console's **Refunds to send**, with the wallet's reference, or as not sent, with a reason;
either hands it to `RefundSettlement`, so the tickets, the order, the buyer's email and the ledger
follow as for any refund. A settled refund of an order Mela collected writes a `REFUND` ledger row
for the organiser's part: with fees included, Mela gives back its own fee's share.

### Payouts to an organiser's bank

Decision 466.

1. **Asking.** The owner asks for an amount, or everything available, in one currency. Under
   `pg_advisory_xact_lock` on the organisation and currency, the API reads the balance, refuses an
   organiser whose check isn't approved (`PAYOUT_NOT_ALLOWED`, 409) or more than is available plus
   any advance their policy allows (`PAYOUT_TOO_LARGE`, 422, with `meta.maximumMinor`), then writes
   the payout and its `PAYOUT` ledger row together. A second request waits for the lock, then
   reads what the first left. The request carries a `clientKey`, looked up first under that lock
   (decision 1057): the same request again returns the payout it made, a key used with another
   currency or amount is refused `REQUEST_KEY_REUSED` (409), and `payout(organization_id,
   client_key)` is unique as the last guard.
2. **Approving.** An admin approves only while the check is approved: a bank account changed since
   is waiting for staff, and approval is refused until they approve it. The payout takes the
   account on the check, and nothing changes it after.
3. **Sending.** Staff make the bank's bulk transfer file from approved payouts: one line each, with
   the full account number opened for it alone. Making it moves them to `SENT`, so the same file
   can't be made twice, and the platform log names them.
4. **Paid or not.** With the bank's reference it is `PAID`, and the box office fees through its
   request are stamped `fee_settled_at`. Refused by the bank, it is `FAILED` with a reason and its
   money goes back (`PAYOUT_RETURNED`). Before sending, the owner can take back a request Mela
   hasn't approved, and an admin can cancel one with a reason; both give the money back.

Each step emails the owner and finance, in each one's language, from the outbox. Holds and advances
come from `PayoutPolicySource` (a new organiser's 7 days after the event, and no advance, until
stream B's per-organisation policy).

What is available never includes buyers' money that is still owed back (decision 622). A refund
asked for and not yet sent, such as an eSewa refund staff send by hand, is held at its full amount
until it settles or fails (`REFUND_PENDING`, which is no ledger row). A cancelled event's proceeds,
net of its refunds already settled, are held however long ago it would have ended, until its buyers
have their money back; and a cancelled event can't be archived while any order on it still holds a
buyer's money, so it can't slip out of that hold or out of Refund everyone.

### Door fees owed to Mela

Decision 470. Mela's fee on a door sale stays owed (`fee_settled_at` empty) until a paid payout
nets it or the organiser pays Mela directly. An admin records a direct payment in the console's
**Door fees owed**: under the payout lock for that organisation and currency, every fee still owed
there is settled by one `UPDATE … RETURNING`, a `fee_payment` row keeps the reference, and the
ledger gains `BOX_OFFICE_FEE_PAID` for exactly what was settled. Nothing owed answers
`NO_DOOR_FEES_OWED` (409).

### Invoices for rupee orders

Decision 468. When a rupee order is paid, online (`CheckoutCompletion`) or at the door
(`BoxOfficeSales`), and its organiser has given a PAN, `InvoiceIssuer` issues its invoice last in
the same transaction: the fiscal year from the payment's day in Nepal, the next number from
`invoice_sequence` (row-locked until the commit, so a rollback gives the number back), and the
order's amounts and names copied. A free order, a pound order, and an organiser with no PAN get
none. The invoice is a PDF on request, never stored: its lines come from the order.

### Reminders

A job every 15 minutes finds published events starting 2 to 30 hours from now, across every organisation, and emails each order on them once: paid or partly refunded, with email on, and paid over 12 hours ago. `order.reminder_sent_at` and a `REMINDER_EMAILED` timeline entry record it. The email links to the tickets page and has no QR code. Each run walks every such event and every order still owed, a page at a time by id, for up to 12 minutes; the next run carries on. One failed address is logged, passed, and tried again on the next run (doc 14, decisions 256 and 419).

## Guest lists

A guest is a £0 order of kind `GUEST` (doc 06), so the door, search and attendee list treat their tickets like any other.

1. **Adding one.** The ticket must be an entry ticket that isn't archived. Someone already on the list, by email or else by whole name, is refused. In one transaction: `HoldsService.takeSold` adds the quantity to `sold` on every pool the ticket draws on, with the same `held + sold + quantity <= capacity` condition a hold uses, then the order, its timeline entry, the audit entry and `order.paid` in the outbox. Tickets are issued straight after commit, and the outbox handler issues them too if that's missed.
2. **Uploading a CSV.** The browser sends the file's text. The server parses it, matches headers loosely, matches tickets by name, and marks each row ready, a duplicate or a problem, with every reason. The preview changes nothing. Confirming reads the file again, refuses it if any ticket lacks room, then adds every ready row in one transaction, or none if a pool runs out. `guest_import` has `UNIQUE(event_id, client_key)`, so a repeated confirm returns the first result.
3. **Emails.** Only when asked, per guest or for an import's guests with an email. The handler sends the guest email when `send_email` is true, and Resend email still works from the order drawer.
4. **Editing.** Name, email and note only, with `If-Match`. The tickets' `updated_at` moves, so scanners' next manifest shows the new name. A different ticket or quantity is a new guest.
5. **Taking a guest off.** Refused once any ticket has been let in. Otherwise tickets go void, every place goes back to its pools, the order becomes `CANCELLED`, and nobody is emailed. Order cancelling refuses guests, so this is the only way.

## 7. Payment plans

**Setup.** The organiser defines deposit percentage, instalment count, last payment date and failure policy.

**Purchase**

1. Buyer sees the entire schedule before paying, including dates, amounts and total.
2. Deposit is charged on-session on the connected account, with `setup_future_usage: 'off_session'`.
3. Order becomes `PLAN_ACTIVE`. Capacity moves to sold. Tickets are created as `RESERVED`, unless the organiser chooses to issue valid tickets early.
4. Instalment rows are written with exact amounts. Any rounding remainder goes on the final instalment, so the total always matches.

**Collection**

```mermaid
flowchart LR
  r[Reminder 3 days before] --> c[Charge off-session]
  c -->|success| p[Mark paid]
  c -->|fail| f[Notify and offer card update]
  f --> rt[Retry after 1, 3 and 7 days]
  rt -->|success| p
  rt -->|exhausted| g[Grace period]
  g --> d[Apply organiser policy: defaulted]
  p --> last{Last one?}
  last -->|yes| v[Tickets valid and sent]
```

- A scheduler job picks due instalments in small batches, using `FOR UPDATE SKIP LOCKED`, so it is safe to run on many workers.
- A deterministic idempotency key such as `instalment:<id>:attempt:<n>` prevents a double charge.
- Off-session charges may require authentication. If so, email a secure link so the buyer can approve it.
- Buyers manage plans with a signed link: see the schedule, change the card, pay early, or pay the balance.
- On default, the organiser's policy decides whether to retain money and release capacity. Those terms must be shown at purchase.

**Legal check needed:** guidance suggests [interest-free plans are generally outside consumer credit regulation](https://tickts.co.uk/blog/event-payment-plans-guide). That source is a competitor's blog. Get legal confirmation before launch. See doc 09.

## 8. Reserved seating

**Scope for launch:** a generator-based builder. Organisers add sections and define rows and seats, then assign price zones. Free-form drawing comes later.

**Model**

- `seating_plan` holds sections, rows and layout coordinates. It is reusable across events.
- `seat_inventory` has one row per seat per occurrence: `AVAILABLE`, `HELD`, `SOLD` or `BLOCKED`.

```sql
UPDATE seat_inventory
SET status = 'HELD', hold_id = $hold_id
WHERE occurrence_id = $occurrence_id
  AND seat_id = ANY($seat_ids)
  AND status = 'AVAILABLE';
-- rows affected must equal the number of seats, or the transaction rolls back
```

Taking seats is all-or-nothing, so a buyer never gets half of their group.

**Frontend**

- Render with SVG up to about 5,000 seats, and switch to canvas above that if testing shows the need.
- Live updates arrive over Server-Sent Events, fed by Redis pub/sub, with polling as a fallback. The dashboard's stream (doc 08, Live updates) is the same route, with a new topic for seats.
- The map must not be the only way to choose. Provide a list-based seat picker for keyboard and screen-reader users, and a best-available option.

## 9. Check-in

```mermaid
flowchart TD
  a[Camera reads QR] --> b{Verify signature}
  b -->|invalid| x[Reject]
  b -->|valid| c{Online?}
  c -->|yes| d[POST scan: unique index decides]
  c -->|no| e[Check local manifest and local scans]
  d --> f[Show result]
  e --> g[Queue scan, show result]
  g --> h[Sync when online, flag conflicts]
```

The door app, `apps/door`, does this:

- **Before doors,** it downloads the event's manifest: every ticket's status, holder, door code and order code, the admissions so far, the gates, and the public keys. It holds no email, phone, address, money or health answer. Every 15 seconds after that, it asks only for what changed since its cursor, which steps back a minute so nothing committed late is missed.
- **On the phone,** the manifest and the queue are sealed with AES-GCM in IndexedDB, under a key the device made and can't export. Signing out deletes the database and the key. A manifest is deleted once the event is a day over, or when the server says the person is no longer on it.
- **Each scan** gets a client id on the device, then goes to the server with a 2.5 second limit. Online, the unique index decides. With no answer, the phone checks the signature with WebCrypto's Ed25519 and the manifest's public key, then applies the same rules as the server (`gate-rules` and `entry-window` in contracts): valid, at a gate that takes it, inside its entry window, and not already in here or elsewhere as far as it knows. The manifest carries every entry window in full, delta or not, so a day pass is refused on the wrong day with no signal exactly as it would be with one (decision 320). A yes is queued with the same client id, so a scan that did reach the server is counted once.
- **Sync** sends the queue in batches of 500. The server reads the tickets, the device's earlier scans, the gates and the entry windows once for the batch, then judges each scan in order as if it had just happened, at the gate it named, closed or not; each admission is its own transaction, because its insert is what settles a race with another door (decision 420). The entry window is the one exception, and is judged on when the person arrived: they walked in while their pass was good, and the record has to say so. One that lost to another door, or whose ticket was refunded meanwhile, is recorded with `is_conflict` and comes back flagged, and the phone lists it under Check these. The Door page counts them.
- **Offline is limited** to 12 hours since the phone last heard from the server, and to the manifest's `valid_until`. After that it admits nobody until it has signal. Doc 07's "short-lived" is this, not a separate session: the Better Auth session itself is the normal one.
- **The service worker never touches `/v1`.** The API is reached through the app's own proxy, so it is same-origin, and the worker excludes it by path. A cached answer would hold attendee names outside the encrypted store and, replayed with no signal, would keep a phone working past this limit (decision 415).
- **Undo** needs signal, because another door has to hear about it before it means anything. The scan stays, with `voided_at` set, and the next manifest tells every phone the ticket can come in again.
- Offline, two devices cannot coordinate. Duplicates are detected at sync and shown to staff. Assigning separate ticket groups to separate gates reduces the risk.

### Box office

Phase N's slice 11 (decisions 456 to 458): selling at the gate, at a counter, and through outlets
and agents, in the door app, on the same inventory as online sales, so nothing is oversold however
a ticket was sold.

**Who sells.** A new role, **Seller**, for an outlet or agent: event-scoped like door staff and
assigned to events the same way, it can sell its own allocation in the door app and do nothing else,
not scan and not read orders. Door staff, event managers, admins and owners can sell too, from what
is open to everyone or from an allocation of their own. Ability `write BoxOffice` sells; `write
Allocation` (owners, admins, event managers) sets allocations aside.

**Allocations.** A number of one ticket set aside for one member, such as 100 General entry for Café
Mandala. It comes out of capacity like a sale does: `inventory_pool.allocated` rises by what is left
of it on each of the ticket's pools, and the pool's CHECK becomes `held + sold + allocated <=
capacity`, so online buyers can never take what an outlet was promised. Selling from it moves places
from `allocated` to `sold` in one conditional statement per pool, and the `allocation` row's
`sold` rises under its own CHECK, `sold <= quantity`. Lowering an allocation hands places back to
everyone, never below what it has sold; raising it takes them in the same conditional update a hold
uses, so it fails cleanly when they are gone. One save sets several tickets for a seller, whole or
not at all (decision 459), and a ticket set to none with nothing sold leaves their list. A member
with an allocation for a ticket sells from it first; a Seller can sell nothing else. **Lock order:** a sale and a change to an allocation both
lock `allocation` rows first, then pools, each in id order, which is the order every checkout
takes pools in. So a seller selling while a manager edits their allocation can't deadlock, and two
devices racing for a seller's last place are told `ALLOCATION_SOLD_OUT`.

**A sale** is `POST /organizations/:orgId/events/:eventId/box-office/sales`, with the lines, how it
was paid (`CASH`, `QR` to the organiser's own account or wallet, or `CARD` on their own terminal),
and optionally the buyer's name, email and phone. It becomes an order of kind `BOX_OFFICE`, written
through the same order and ticket code as every other, so the door can't tell its tickets apart:

- **Price** is exactly what checkout charges (decision 456): the ticket, Mela's fee under the
  event's fee mode, so a passed-on fee is in the all-in price the buyer pays at the gate as online,
  and the SMS fee if they want their tickets texted. No promo codes at the door. Mela never holds
  this money, so its fee is recorded on the order as **owed** by the organiser:
  `platform_fee_minor` as on any sale, with `fee_settled_at` empty until a rupee payout (slice 10)
  takes it or an invoice (slice 12) does. The Box office report shows what is owed.
- **Idempotent:** the door app makes a key per sale, and `order.box_office_key` is unique per
  organisation, so a retry on a flaky connection gets the first sale back rather than a second.
  The key follows the cart and how it was paid (decision 1057): the app keys each cart apart, and
  the API compares the stored sale's tickets and payment with the request, answering a key used on
  other tickets, another way of paying or another event `REQUEST_KEY_REUSED` (409) instead of the
  first receipt.
- **Online only:** capacity is decided on the server, so a phone with no signal says sales need a
  connection while scanning carries on offline.
- **Who and how** stay on the order: `sold_by_id`, `door_payment` and `allocation_id`, so the
  report can say what each seller should hand in.

**The ticket** goes to the buyer how they like (decision 458): its QR on the seller's screen to
photograph, a print of it (A4, or 80 mm receipt width for a thermal printer, from the tickets PDF
with `?format=receipt`), an email if they gave an address, or an SMS if they gave a mobile Mela
texts. A text adds the SMS fee to the sale, as online (decision 453); the number is not proved, so
it never finds orders by phone (decision 455). Nothing is printed before it is sold, so
paper is never a valid ticket by itself.

**Reports.** The event's **Box office** page in the dashboard lists allocations (who, which ticket,
set aside, sold, left) with a field to change each, and the takings by seller and by how they were
paid: what each should hand over. In the door app, a seller sees their own: sold today and cash to
hand in. Box office orders count in the event's sales and its attendee list like any other, marked
**Box office** with how they were paid. Their Mela fee is owed rather than taken, so the report and
the order say so until it is settled.

## 10. Virtual waiting room

Disabled by default, and enabled for each high-demand on-sale.

1. Traffic goes to a static queue page that the CDN serves, so the API isn't touched.
2. Visitors join a Redis sorted set. Those arriving before sale time get a random position, so being early offers no advantage.
3. A worker admits batches at a rate that the system has been proven to sustain.
4. Admission is a short-lived signed token that the checkout endpoint requires.

## 11. Background jobs

| Job | Schedule |
|---|---|
| Outbox relay | Every 5 seconds, 100 events to a transaction, until none is left or 4 seconds have passed |
| Sweep expired holds | Every 30 seconds |
| Charge due instalments | Every 15 minutes |
| Instalment reminders | Hourly |
| Reconcile open payments with Stripe | Every 10 minutes |
| Refresh every connected account from Stripe | Hourly |
| Publish scheduled events | Every minute |
| Refresh reporting read models | Event-driven, with a nightly rebuild |
| Daily financial reconciliation | Nightly |

**Reconciling payments.** A checkout whose payment started over 5 minutes ago, and that has no order and wasn't refunded, is asked about at Stripe through the same path as the `payment_intent.succeeded` webhook. So it ends the same way: an order, or a refund if the tickets have gone, and a race with a late webhook still writes one order. Each one found is logged as an error, because it means a webhook went missing (doc 10). A payment still unpaid an hour after it started, on a checkout that expired, is cancelled at Stripe, its code's use given back and the payment taken off the checkout (a cancelled checkout never keeps one, decision 620), so a buyer who left can't pay for places they no longer hold, and the job stops asking about it. Stripe refuses to cancel once money is moving, so those are asked about again on the next run. Each organisation is handled in its own context, 200 payments a run, and one organisation's error doesn't stop the rest.

**Reconciling accounts.** Every connected account is fetched from Stripe each hour, through the same code as the account webhooks, and a change of status is recorded as Mela in the audit log. Without a Stripe key, it does nothing.

The nightly financial reconciliation, comparing totals with Stripe's balance transactions, comes with the financial reports in Phase 4.

A scheduled event is a draft with `publish_at` set. The job finds due events across every organisation, then handles each in that organisation's own context, using the version it read so a change made since then wins. If the event is still ready it publishes as usual, through the same transition as the button. If not, it stays a draft, loses its time, gets `publish_failed_at` and appears in the attention list until someone deals with it.

Every job must be idempotent, have a retry policy, and send exhausted failures to a visible dead-letter queue with an alert.
