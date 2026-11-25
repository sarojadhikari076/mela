# 06. Domain Model & Database

## Schema rules

| Rule | Detail |
|---|---|
| Primary keys | UUIDv7, time-ordered and not guessable by counting |
| Public references | Short human codes for orders, such as `ML-7K3M9Q` |
| Money | `amount_minor INTEGER` + `currency CHAR(3)` |
| One currency per event | `event.currency`, and a composite key `(event_id, currency)` → `event(id, currency)` on `ticket_type`, `option_choice`, `promo_code`, `checkout`, `order` and `refund`, so no row carries another currency and a sum over one event is one currency (decision 430). The keys are `NO ACTION`, so a draft deleted with its tickets is checked after the cascade, and an event's currency is fixed once anything refers to it |
| Time | `timestamptz` in UTC, plus an IANA timezone on the event |
| Tenancy | `organization_id` on every tenant-owned table |
| Deletion | Soft delete only for user-managed content. Financial rows are never deleted |
| Flexible data | JSONB only for true snapshots and custom answers, never for queryable facts |
| Constraints | Enforce invariants with CHECK, UNIQUE and FK constraints as well as code |
| Schema files | Prisma multi-file schema, one file per module |

## Core model

```mermaid
erDiagram
  ORGANIZATION ||--o{ MEMBER : has
  USER ||--o{ MEMBER : joins
  ORGANIZATION ||--o{ EVENT : runs
  EVENT ||--|{ OCCURRENCE : scheduled_as
  EVENT ||--o{ TICKET_TYPE : sells
  EVENT ||--o{ INVENTORY_POOL : limits
  TICKET_TYPE }o--o{ INVENTORY_POOL : draws_from
  CHECKOUT ||--o{ HOLD : reserves
  HOLD }o--|| INVENTORY_POOL : against
  EVENT ||--o{ ORDER : receives
  ORDER ||--|{ ORDER_ITEM : contains
  ORDER_ITEM ||--o{ TICKET : issues
  ORDER ||--o{ REFUND : reversed_by
  TICKET ||--o{ SCAN : checked_by
```

A payment is not a table: its provider and reference are columns on the checkout and then the order
(see "Checkout" below), and a refund belongs to the order. What follows is **planned, not built** —
payment plans (doc 12, Phase 5) and reserved seating (Phase 6) — and none of these tables exists:

```mermaid
erDiagram
  ORDER ||--o| PAYMENT_PLAN : financed_by
  PAYMENT_PLAN ||--|{ INSTALMENT : schedules
  OCCURRENCE ||--o| SEATING_PLAN : uses
  SEATING_PLAN ||--|{ SEAT : contains
  TICKET ||--o| SEAT : assigned
```

## Key tables

### Inventory

```sql
CREATE TABLE inventory_pool (
  id              uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization(id),
  event_id        uuid NOT NULL REFERENCES event(id),
  name            text NOT NULL,
  capacity        integer NOT NULL CHECK (capacity >= 0),
  held            integer NOT NULL DEFAULT 0 CHECK (held >= 0),
  sold            integer NOT NULL DEFAULT 0 CHECK (sold >= 0),
  allocated       integer NOT NULL DEFAULT 0 CHECK (allocated >= 0),
  CONSTRAINT pool_not_oversold CHECK (held + sold + allocated <= capacity)
);
```

`pool_not_oversold` is live, along with checks that nothing goes negative. Editing a pool's capacity relies on it, so capacity can't drop below what is sold, held or set aside. `allocated` is what box office sellers have been set aside and not yet sold (decision 457): every statement that takes a place, a hold, a sale, a guest or an allocation, keeps the same guard in the same statement, and a seller's sale moves places from `allocated` to `sold` in one. `ticket_type_pool`'s foreign keys include the event, so a ticket type can't draw from another event's pool.

A ticket type draws from one or more pools. A "Weekend + Camping" ticket can consume both a site-capacity pool and a camping pool, and an early-bird and a standard ticket can share one pool.

### Catalog

```mermaid
erDiagram
  EVENT ||--o{ TICKET_CATEGORY : groups
  TICKET_CATEGORY ||--o{ TICKET_TYPE : holds
  TICKET_TYPE ||--o{ TICKET_TYPE_POOL : draws_from
  TICKET_TYPE }o--o| TICKET_TYPE : released_after
  TICKET_TYPE ||--o{ TICKET_ADD_ON : offered_with
  EVENT ||--o{ OPTION_GROUP : asks
  OPTION_GROUP ||--o{ OPTION_CHOICE : offers
  OPTION_CHOICE |o--o| INVENTORY_POOL : limited_by
  TICKET_TYPE }o--o{ OPTION_GROUP : asks
```

| Concept | Where | Meaning |
|---|---|---|
| Category | `ticket_category` | A heading for buyers and a column for organisers. It only groups |
| Item type | `ticket_type.item_type` | Entry, merchandise, parking, camping, food and drink, upgrade or other. Only an entry ticket issues a QR code |
| Sale mode | `ticket_type.sale_mode` | Sold alone, or only as an add-on. `ticket_add_on` names the tickets it goes with, and no rows means every entry ticket |
| Status | `ticket_type.status` | The organiser's intent: draft, active, paused or archived |
| Sales state | Never stored | Worked out by `resolveSalesStates` in the catalog module, from the status, dates, stock, earlier releases and the event |
| Own limit | A pool with `is_dedicated` | A ticket's own quantity. It's a normal pool, so holds and `pool_not_oversold` protect it |
| Sales window | `sales_starts_at`, `sales_ends_at` | When it can be bought. Null means open-ended |
| Entry window | `valid_from`, `valid_until` | When it admits someone, for day passes. Null means the whole event, which is nearly every ticket. Both ends count: "from 10am until 11pm" includes 10am and 11pm. The door refuses a ticket outside it with `OUTSIDE_WINDOW`, online and off, judged on when the person arrived (decision 320) |
| Release | `release_after_id` | Goes on sale once the earlier ticket sells out, ends or is archived |
| Option group | `option_group` | One thing to ask, attached to any number of tickets through `ticket_type_option_group`. Single choice, multiple choice or text, asked per item or per order, required or optional. `is_sensitive` marks answers that may be health data |
| Choice | `option_choice` | One answer. `price_change_minor` is 0 or at least 50p, and never negative. `pool_id` points at a dedicated pool when the choice has stock, so holds and `pool_not_oversold` protect it like a ticket's own limit |

Checks enforce that windows end after they start, order limits make sense, only add-ons have a per-parent limit, and nothing is released after itself. Composite foreign keys stop a ticket pointing at another event's category, release or add-on parent, and stop an option or its stock crossing events.

Rules that span tables live in `optionGroupInputSchema`: text questions have no choices, per-order options have no price or stock, and a required option needs a free choice. A ticket's `stock.available` also falls when a required option has run out, because every choice has stock and none is left. It's derived by `requiredOptionLimit`, so nothing is stored.

Answers are kept in the buyer's words, because options can change after a sale. A checkout holds them as JSON, on `checkout_item.answers` and `checkout.order_answers`. An order holds them as `order_answer` rows, with `order_item_id` null for a whole-order question. `is_sensitive` is copied across, and `choice_names` never holds a sensitive answer, because it's printed on tickets and emails.

Removing a choice or an option is refused while its stock is sold or held. The pool row stays, unlinked, because expired holds still point at it.

`position` orders categories and cards. A move rewrites the target category's positions while holding a row lock on it, and doesn't change `version`.

### Media

`media` holds one row per image, from the upload request onwards. `PENDING` means a browser was given somewhere to upload, and `READY` means the API has checked and re-encoded the file. `kind` is `EVENT_COVER`, `EVENT_LOGO` or `TICKET_IMAGE`.

`event.cover_image_id`, `event.logo_image_id` and `ticket_type.image_id` point at it. Their composite foreign keys include the event, so an image can't be used by another event. A public address is worked out from the organization and image ids, so showing an image needs no query, and replacing one means a new id rather than a changed file.

### Order pricing snapshot

An order stores everything needed to explain it for years, independent of later catalogue changes.

```
order: subtotal_minor, discount_minor, buyer_fee_minor, vat_minor,
       total_minor, platform_fee_minor, currency, fee_mode, pricing_version,
       fee_percent_bp, fee_fixed_minor, fee_cap_minor,
       payment_provider, payment_reference, payment_account_id
order_item: organization_id, event_id, ticket_type_id, name_snapshot, unit_price_minor, quantity,
            discount_minor, buyer_fee_minor, vat_rate_bp
```

Rates are stored in basis points. 20% VAT is `2000`.

`organization.brand_color` is the organiser's colour, a `brand_color` enum of ten names defaulting
to `RED`. It holds a name, never a hex: what each name looks like is in
`packages/contracts/src/branding.ts`, so the stylesheet, the emails and the picker cannot disagree
about it (doc 14, decision 309).

`organization.currency` is what the organisation's new events are created in, and where a new
Stripe account opens (decision 433). It is copied onto each event when it is made, so changing it
moves nothing: an event keeps its own (decision 430).

`organization.offers` is what the organisation offers (decision 670): `TICKETS`, `VENUE` or
`BOTH`, an `organization_offers` enum defaulting to `TICKETS`, so every organisation made before
venues sells tickets with no backfill and none can offer nothing. The dashboard's menus follow it;
the API refuses to switch tickets off while a published event still has an occurrence to come.

`organization.country` (ISO 3166 alpha-2) and `organization.time_zone` record where it was set up
(decision 763). Setup asks only the country, which sets the currency and the home zone; the zone is
where records belonging to no one event are read, and a new event starts on it. Rows made before
took the country and zone their currency implied (EUR as France), so no record moved.

`organization.vat_number` and `organization.vat_rate_bp` hold the VAT setting. No number means not registered, and `organization_vat_rate_valid` then insists on a rate of 0. An order copies the rate into `vat_rate_bp`, so changing the setting never changes past orders.

### Venues (doc 22, decisions 672 to 674)

Owned by `venues`. Every table has `organization_id`, and every link between them includes it in
a composite foreign key, so the database refuses a part, rent or hall from another venue.

| Table | Holds |
|---|---|
| `hall` | A hall: name, seated and standing capacity, `archived_at`. `UNIQUE (id, organization_id)` for the composite keys |
| `hall_part` | One single hall a combined hall stands on: `(hall_id, part_id)`, `hall_part_not_itself` |
| `shift` | Local start and end as minutes after midnight; an end past 1,440 is the next day. `shift_times_valid` keeps it within a day |
| `hall_rent` | A hall's rent for a shift without food, in minor units. No row: not let on its own |
| `menu_package` | A per-plate price, the guaranteed minimum, whether the hall is included and the menu as text lines |
| `venue_add_on` | A price once a booking or for every plate (`venue_add_on_unit`) |
| `peak_price` | A rise in basis points on saait dates or in BS months 1 to 12 (`peak_price_kind`), with an optional higher minimum; deleted, not archived, since a quote keeps the rise it used |
| `booking_terms` | One row a venue: advance, balance and guarantee days, hold days, cancellation rules as JSON, notes |

### Bookings (doc 22, decisions 690 to 698)

Owned by `bookings`. Every table has `organization_id`, and every link to a hall, shift or booking
includes it in a composite foreign key.

| Table | Holds |
|---|---|
| `booking` | One family's enquiry, then booking: status, source, occasion, family name and E.164 number, guests, notes, the slot (`hall_id`, `shift_id`, `date`, a calendar day in the venue's clock), `held_until`, `lapsed_at`, `confirmed_at`, `completed_at`, `cancelled_at`, `cancel_reason`, and `currency`, the one every amount on it is in: the venue's when it is logged, moved with the venue's only while no money is on it, then fixed (decision 1079; a trigger fills it for a writer that leaves it out). CHECKs: the slot is whole or absent and required once held; `held_until` exactly while HELD; `cancelled_at` exactly while CANCELLED |
| `hall_block` | One physical hall a booking stands in, for a `tstzrange` (`during`), until `released_at`. **`hall_block_no_overlap` excludes two unreleased blocks of one hall at overlapping times** (decision 691); a combined hall writes one for each part |
| `waitlist_entry` | An enquiry waiting on a hall, shift and day; `freed_at` once that slot is wholly free. `UNIQUE (booking_id, hall_id, shift_id, date)` |
| `booking_appointment` | A visit or tasting (`appointment_kind`) at a time, with a note and `done_at` |
| `booking_quote` | A quote for a held booking (P1e, decisions 699 to 703): what was asked for (`input`), the priced lines (`priced`), the total with its VAT inside, the rate, the advance, the currency, the terms as they stood, `texted_at`, `replaced_at`, `accepted_at`, and the family's code (hash, expiry, attempts, codes sent). `booking_quote_one_open_idx` and `booking_quote_one_agreed_idx` allow one open and one agreed quote a booking (P1g, decision 708) |
| `booking_instalment` | One payer's part of one stage of the schedule (`instalment_stage`: ADVANCE, INSTALMENT, BALANCE), with its `sequence`, `due_on` and `amount_minor`, replaced whole when a new schedule is agreed (decision 722) |
| `booking_payment` | Money a family paid the venue: amount and currency, `booking_payment_method`, payer, reference, the venue's bill number, `status` RECORDED → CONFIRMED or VOIDED, who took it, who saw it arrive and when, who voided it and why. `UNIQUE (booking_id, client_key)`; `booking_payment_state_recorded` holds each state to its own facts; a trigger refuses DELETE (decision 724) |
| `receipt` | One confirmed payment's receipt: `fiscal_year` and `number` on the venue's RECEIPT series (`UNIQUE (organization_id, fiscal_year, number)`), `amount_minor`, `issued_at`, and `facts`, everything it says as issued. A trigger lets it change only by being voided once, with a reason (decisions 723 and 725) |

`booking` gains the accepted quote's copy (P1e, decision 700): `quote` and `terms` as JSON, `total_minor`, `advance_minor`, `quote_accepted_at` and `phone_verified_at`, whole or absent by `booking_quote_whole`. A cancellation by the terms records `cancel_keep_bp`, `cancel_kept_minor`, `cancel_refund_minor` and `cancel_unpaid_minor` (P1g, decision 707), whole or absent and only on a cancelled booking.

None of these is a `LedgerEntry`: the money is the venue's, paid to the venue (decision 663).

### The family pack (doc 22, P2; decisions 921 to 933)

Owned by `hosts`, and never read by the venue beyond counts (rule 4). Every table has
`organization_id`, the booking's venue, and its key to `booking` includes it.

| Table | Holds |
|---|---|
| `booking_delegate` | Someone the host trusts with the booking's page (P2a): `name`, `phone` (E.164, `booking_delegate_phone_e164`), `permissions` (`delegate_permission[]`: `MONEY`, P2d's `GIFT_TABLE` and `GIFTS`; P2b adds its own), `created_at`, `removed_at`. `booking_delegate_one_live_idx` holds one live row a number on a booking; a removed row stays. `booking_delegate_live_phone_idx` finds a number's bookings across venues |

| `household` | One invitation (P2b): `name`, `invited` (1 to 30, `household_invited_range`), `phone` (E.164 or null), the answer `rsvp_count` with `rsvp_at` (whole or absent, `household_rsvp_whole`; never above `invited`, `household_rsvp_range`), `texted_at`, `removed_at`. `household_live_idx` serves a booking's live list. `pass_order_id` (P2c) is the guest order holding its pass, unique, keyed to `order (id, organization_id)` |
| `contact` | An account's own household to invite (decision 1126): `user_id`, `name`, `invited` (1 to 30), `phone` (E.164 or null), `tags` (up to eight), deleted with the user. `household.contact_id` names the contact a household was invited from, set to null if the contact goes; the household keeps its own name, count and mobile |
| `function_event` | A confirmed booking's function as a private event (P2c, decision 931): `booking_id` (the key), `event_id` (unique) and `ticket_type_id`, the staff-only "Household pass", keyed to `booking` and `event` with the organisation. The event carries `is_function`, which keeps it out of the plan's live and total events (decision 936) |

`delegate_permission` is `MONEY` and `GUESTS` (P2b). A household's invitation by SMS is a
`message` of purpose `INVITE` against the booking (decision 928).

The host is not a row: it is whoever holds `booking.family_phone`, which `booking_family_phone_idx`
finds across venues. The family's proof of a number is signed, not stored (decision 923), and its
code lives in `ticket_lookup` under the `family` purpose, like a buyer's (922).

### The sagun ledger (doc 22, P2d; decisions 950 to 957)

Owned by `gifts`, and read by no venue role, route or screen (rule 4). `delegate_permission` gains
`GIFT_TABLE` and `GIFTS` (decision 951).

| Table | Holds |
|---|---|
| `gift` | A gift received at one of the family's functions: `organization_id` and `booking_id` (its key to `booking` includes both), `client_key`, the phone's own key, unique with the booking so a resent write lands once (953); `written_by`, the delegate who wrote it or null for the host; `sealed`, the giver, method (`CASH`, `QR` or `GOODS`), amount in minor units (null in kind), note and writer's name as one value sealed under the gift keys and bound to the booking and key (954, `gift_sealed_format`); `currency`; `written_at`, the phone's clock within the week before arrival; `struck_at`, set once for a mistake, never deleted |
| `given_gift` | What the family noted it gave at another household's function (956): `owner_phone`, the host's number (E.164, `given_gift_owner_phone_e164`), `sealed` (household, method, amount, note, bound to the number), `currency` and `given_on`. No venue and no booking: it happened at nobody's booking on Mela |

Totals are added up after opening, in the app; nothing sums a gift in SQL. Erasure deletes both
outright (957), and `pnpm payouts:reseal` moves both onto the newest key with bank accounts.

### The page from abroad (doc 22, P2e; decisions 958 to 965)

Owned by `abroad`. The host manages it; anyone with its link reads it; the venue never does.

| Table | Holds |
|---|---|
| `abroad_page` | One a booking (`booking_id`, `organization_id`, the booking's key): `key`, 16 random bytes in base64url (`abroad_page_key_shape`, unique), `is_open`, `stream_url` (https on a YouTube or Facebook host, checked by the API; `abroad_page_stream_https`), `sagun_note` (500 characters), `sagun_qr_key`, where the family's re-encoded QR image is published |
| `blessing` | A guest's blessing on a page: `name` (60), `message` (300), `status` (`blessing_status`: `PENDING`, `SHOWN`, `HIDDEN`), `created_at`, `decided_at`, set exactly when it isn't waiting (`blessing_decided_when_decided`). Deleted with its page |

Erasure deletes the page, its blessings and its image with the family's bookings (965).

### A family's functions (doc 24, ADR 0013; K1.1, decision 1107)

Owned by `occasions`. A function belongs to its members, not to any organisation, so these tables
carry `occasion_id` and the occasion client (`core/occasion-scope`) adds it to every query, as the
tenant client adds `organization_id`. `scoping/scoped-models.spec.ts` decides every model in the
schema as a tenant's, an occasion's or the platform's.

| Table | Holds |
|---|---|
| `occasion` | `kind` (`occasion_kind`: wedding, engagement, bratabandha, pasni, birthday, puja, memorial, corporate, college, other), `title` (80, or empty for the kind's name), `status` (`PLANNING` → `DONE`, or `CANCELLED`, with `cancelled_at` set exactly then: `occasion_cancelled_when`), `date` (the function's own day, or null while it isn't fixed), `setting` (`HOME`, `VENUE`, `UNDECIDED`), `local_level_id` and `ward` (the composite key `occasion_ward_fkey` to `ward` holds the pair; a home has a local level, `occasion_home_has_place`; a ward has one, `occasion_ward_has_local_level`), `guest_estimate`, `budget_minor` (**bigint** paisa up to Rs 100 crore, `occasion_budget_in_range`, since a wedding's budget passes the Rs 2.14 crore an integer holds), `currency` (`NPR` only, `occasion_currency_rupees`) |
| `ceremony` | A part of the function: `kind` (`ceremony_kind`), `name` (the family's own, required for `OTHER`: `ceremony_other_is_named`), `date`, `start_minute` and `end_minute` (minutes of the day, the end after the start: `ceremony_minutes_in_day`), `place` (free text), `position`. Started from the kind's template (`CEREMONY_TEMPLATES`), each dated from the function's day, and moved with it |
| `occasion_member` | The people it belongs to: `role` (`HOST`, `COHOST`), `name`, `phone` (E.164, `occasion_member_phone_e164`), `permissions` (`occasion_permission[]`: `PLAN`, `VENDORS`, `MONEY`, `GUESTS`, `GATE`, `GIFT_TABLE`, `GIFTS`), `removed_at`. One live row a number on a function (`occasion_member_live_phone_key`) and one live host (`occasion_member_live_host_key`), both partial unique indexes. The host holds every permission whatever the row says |

`plan_task` (K1.5, decision 1110) holds the plan: `key` (`plan_task_key`, a template's task,
worded by the screens) or `title` (the family's own; `plan_task_named` asks one), `days_before`
(a template's timing from the function's day) or `due_on` (a date the family set, which wins),
`assignee_id` with a composite key to `occasion_member(id, occasion_id)` and `ON DELETE SET NULL
(assignee_id)`, `done_at`, `position`; one task a template key a function.

`occasion_vendor`, `vendor_payment` and `budget_line` (K1.6, decision 1111) keep its money as a
record: a vendor the family added (`category` as `vendor_category`, `name`, `phone` in E.164 or
empty, `agreed_minor` bigint paisa to Rs 100 crore), each payment recorded against it under the
composite key `(vendor_id, occasion_id)` (`amount_minor` from 1 paisa, `paid_on`, `method` as
`vendor_payment_method`), and one planned sum a service (`PK(occasion_id, category)`).

**The family pack's expand half** (K1.3, decision 1112): `booking`, `household`, `function_event`,
`gift`, `abroad_page` and `blessing` carry `occasion_id` beside their booking (`ON DELETE SET
NULL`), and the database keeps it: `mela_ensure_booking_occasion(booking)` makes a booking's
occasion with the booking's own id, its host the booking's number and its co-hosts the delegates
by their ids; the trigger `booking_follows` makes it once a booking is held for a family and
follows its day, guests, name, kind, state and number; `booking_delegate_follows` keeps each
delegate the same co-host; the pack's tables get their occasion on insert, a blessing its page's;
and `mela_backfill_family_occasions()` makes it all for what exists. The family page asks the
function's live members who a number is (decision 1118), and `gift`, `abroad_page` and `blessing`
are the function's tables, read and written by the occasion client with the venue's keys still
beside (`VENUE_KEYED_OCCASION_MODELS`, decision 1119), and so are `household` and
`function_event` (decision 1120), whose event stays in the organisation that runs the door; a
household's link, the worker and a venue's headcount enter the function with no member
(`OccasionContext.enterFunction`). A function no palace booked keeps households too, with no
`booking_id`, and its passes' event lives in Mela's functions organisation (decision 1121);
`function_event` has its own id, unique by its function and by its booking. K1.8 drops the old
keys and the triggers.

A number may host twenty functions in planning at once, counted under an advisory lock on the
number. Erasure of a proved number deletes the functions it hosts, with their ceremonies and
co-hosts, and its member rows on others' (ADR 0013).

### Nepal's places (doc 24, decision 1107)

Owned by `places`; reference data, the same for everyone, written once by the migration
`places_and_occasions` from the list it names and never by the API.

| Table | Holds |
|---|---|
| `province` | 7: `id`, `name_en`, `name_ne`, under their constitutional names |
| `district` | 77: `province_id`, `name_en`, `name_ne` |
| `local_level` | 753: `district_id`, `kind` (`local_level_kind`: 6 metropolitan cities, 11 sub-metropolitan, 276 municipalities, 460 rural municipalities), `name_en`, `name_ne`, without the kind in the name |
| `ward` | 6,743: `PK(local_level_id, number)`, numbered from 1 (`ward_number_positive`) |

### Checkout

```
checkout       organization_id, event_id, client_key, device_key, client_address, status, first_name, last_name, email, age_confirmed,
               minimum_age, currency, fee_mode, vat_rate_bp, expires_at, payment_provider, payment_reference,
               payment_account_id, payment_attempt   UNIQUE(event_id, client_key), UNIQUE(payment_provider, payment_reference)
checkout_item  checkout_id, ticket_type_id, name, unit_price_minor, quantity, choice_ids, choice_names
```

`status` is `OPEN`, `COMPLETED`, `EXPIRED`, `CANCELLED`, `REFUNDING` or `REFUNDED`. `REFUNDING` is a paid checkout claimed for a refund that hasn't been sent yet; nothing completes it, and buyers read it as `REFUNDED` (decision 732). An open checkout past `expires_at` reads as expired before the sweeper reaches it. Prices are worked out again from `checkout_item`, never stored as a total.

A payment is three columns, on the checkout and then on the order: `payment_provider` (`STRIPE`, checked by `*_payment_provider_known`), `payment_reference`, the provider's own id for it, and `payment_account_id`, the account the money landed in: the organiser's Stripe account, or null where Mela collects. The provider and the reference are both set or both null (`*_payment_named`). The account is kept, not read from the organisation, so a payment is always asked about where it was made, even after the organiser reconnects Stripe (decision 434). `payment_provider` is `STRIPE`, `KHALTI` or `ESEWA` (decision 437). `checkout.language` and `order.language` are the buyer's language, `en` or `ne`, checked by `*_language_known`: set when the checkout is made and when payment starts, and copied to the order (decision 440). `checkout.payment_url` is where the buyer pays a payment the provider hosts, Khalti's, so Pay goes back to an open link rather than starting a second (decision 436).

**Tickets by phone (decisions 448, 453 and 454).** `checkout.phone_channel` is the paid channel
the buyer picked, `SMS` (`WHATSAPP` and `VIBER` in 8c), or null, and `checkout.phone_verified_at` is
when they proved the number; changing `phone` clears it. A number in a country Mela texts is kept as
E.164 (`+9779812345678`), whatever channel is chosen, so ticking SMS again keeps its proof. The live
code is `phone_code_hash`, `phone_code_expires_at`, `phone_code_attempts`, `phone_codes_sent` and
`phone_code_sent_at`, each step one statement. The order copies the channel and the proof only when
it paid the message fee, and `order.email` may be empty only when the order has a proved number or
is a guest, which `order_contact_present` holds. A box office order (decision 456) is kind `BOX_OFFICE`, with no checkout: `door_payment` (`CASH`, `QR` or `CARD`), `box_office_key`, unique per organisation so a retried sale is the same sale, `sold_by_id`, `allocation_id` when the whole sale came out of one allocation, and `fee_settled_at`, empty until a payout or an invoice settles Mela's fee, which it never took. `order_box_office_paid` holds those to that kind, and `order_contact_present` lets it have no email and no proved number. `order.message_fee_minor` is what the buyer paid
for SMS: part of `platform_fee_minor`, never more (`order_message_fee_within_platform_fee`), and
kept apart only so a receipt can name it. There is no organiser setting: every event offers SMS
on an order with something to pay (decision 453).

### Platform settings and organisation terms

Owned by `platform-settings` (decisions 490 to 495); staff change them through `platform-admin`,
each change in one transaction with its platform log entry.

```
platform_setting           key (PK), value JSONB, updated_by_id, updated_by_name, updated_at
organization_policy        organization_id (PK, FK cascade), trust_level, limit_overrides JSONB,
                           feature_overrides JSONB, payout_hold_days, advance_limits JSONB, updated_at
organization_fee_override  organization_id, currency, percent_bp, fixed_minor, cap_minor,
                           valid_from, valid_to, reason, created_by_id, created_by_name
organization_daily_usage   organization_id, key, day (UTC date), used   PK(organization_id, key, day)
platform_view_grant        staff_user_id, organization_id, reason, started_at, expires_at, ended_at,
                           viewed_paths   UNIQUE(staff_user_id) WHERE ended_at IS NULL
platform_announcement      title_en, body_en, title_ne, body_ne, severity, audience, currency,
                           organization_ids, starts_at, ends_at, created_by_id, created_by_name
announcement_dismissal     announcement_id, user_id, dismissed_at   PK(announcement_id, user_id)
saait_date                 kind (MARRIAGE | BRATABANDHA | PASNI), date (AD DATE), bs_year, bs_month,
                           bs_day, created_at   UNIQUE(kind, date), UNIQUE(kind, bs_year, bs_month, bs_day)
complaint                  reference (UNIQUE), name, email, phone, order_code, organization_id,
                           category, message, language, status, assignee_id, assignee_name,
                           due_at, created_at, resolved_at
complaint_reply            complaint_id (FK cascade), author_id, author_name, body, created_at
vendor_interest            name, business, phone (UNIQUE, E.164), email, categories (vendor_category[]),
                           area (vendor_area), town, link, note, source (WEB | VISIT), language,
                           created_at, updated_at
```

A saait date (decisions 665 and 676) is Mela's reference data, not any organisation's, so it has
no `organization_id` and isn't a tenant model: one row a day and kind, entered by staff a month at
a time from the published patro. `date` is the AD calendar day it falls on, which a booking's date
will match; the BS day beside it is what staff typed, kept so the console lists a year by its
months. The console converts with `adDayOf` (`packages/i18n`), which refuses a day the month
doesn't have, and a CHECK holds the month to 1-12 and the day to 1-32. The migration loads BS
2083's 41 marriage dates.

The vendor waitlist (decision 1104, doc 24's K0) keeps one row a number, which a second sign-up
from the same number updates. CHECKs hold at least one category, a known language, and a town for
a vendor based outside the Valley. It has no `organization_id`: a vendor on it isn't on Mela yet.

A complaint (decision 501) is `OPEN`, `ANSWERED` once staff reply, or `RESOLVED`. CHECKs hold its
reference to `CMP-` and six characters, its language and category to the known ones, `due_at` to
exactly 15 days after `created_at`, and `resolved_at` to being set exactly when it is resolved.
`organization_id` is the organiser of the order it names, found when it is sent, and has no foreign
key, so a complaint outlives an organisation.

A notice's audience is `EVERYONE`, `CURRENCY` with `currency` set, or `ORGANIZATIONS` with
`organization_ids` set, which `platform_announcement_currency_named` and
`..._organizations_named` hold; `ends_at` is after `starts_at` (decision 500).

`organization_daily_usage` is the ledger for daily limits (decision 497): a send adds to it in one
statement that refuses to pass the limit, and `used` is never negative. Count limits have no table:
each is counted from its own rows inside the transaction that writes, under an advisory lock
(decision 496).

A setting with no row has its default in `PLATFORM_SETTINGS` (contracts), and every value is parsed
through its key's schema. An organisation with no policy row is `NEW` with nothing overridden;
`trust_level` is the `trust_level` enum. The three JSONB columns must be objects
(`organization_policy_overrides_are_objects`) and the hold 0 to 90 days. A fee override's window
is half-open, `[valid_from, valid_to)`; CHECKs hold the currency code, `percent_bp` 0 to 10,000,
non-negative amounts, `valid_to > valid_from` and a ten-character reason, and
`organization_fee_override_no_overlap` (an exclusion constraint over btree_gist) refuses two for
one organisation and currency whose windows overlap.

`checkout.fee_percent_bp`, `fee_fixed_minor` and `fee_cap_minor` are the fee schedule the checkout
was opened on, and `sms_fee_home_minor` and `sms_fee_abroad_minor` its SMS prices, null together
where the currency has none (`checkout_fee_schedule_valid`, `checkout_sms_fees_valid`). The order
copies the schedule onto its own three columns, which are null on orders from before decision 495
and on guests (`order_fee_schedule_valid`: all three or none). So a fee or SMS price staff change
reaches new checkouts only.

### Messages

`message` is one SMS Mela sent about an event or a venue's booking (decision 721):
`organization_id`, `event_id` with `order_id` or `checkout_id`, or else `booking_id` with its
`send_key`, `channel`,
`purpose` (an event's `CODE`, `TICKETS` or `RESEND`; a booking's `RECEIPT`, `REMINDER` or
`WAITLIST`),
`segments`, `provider` (`SPARROW`, `TWILIO` or `MAILPIT`, checked by `message_provider_known`) and
`provider_reference`, `status` (`PENDING`, `SENT` or `FAILED`) and `created_at`. It charges nobody
(decision 453): it is how a retry never sends twice, and how Mela sees what it spends by gateway. An
event's texts are paid by its buyers' message fees; a booking's are on the venue's plan, each
taking one of the organisation's texts for the day atomically with its row, before it is sent, and
none for a key already sent; refused once they are used up; and counted by
`BookingMessages.sentSince`.
It holds no number and no text, so erasure has nothing to find in it. Composite keys tie it to its
event and organisation (decision 413); `booking_id` gets its key to `booking` in P1f, when that
table exists. `checkout_id` has no foreign key, because closed checkouts are deleted after 30 days.
CHECKs hold the channel, purpose and status; `message_one_subject` holds exactly one of event and
booking, and `message_belongs` a code to a checkout, tickets to an order, and a booking's message
to neither, with a key. `message_order_tickets_once` lets an order's tickets go once per channel
by themselves, `message_booking_once` a booking's text once per key, and an order's resends are
capped at three. Codes for Find my tickets and My data are
not recorded here: they belong to no event.

### Tickets

```
ticket  organization_id, event_id, order_id, order_item_id, position, name, manual_code, key_id, status
        UNIQUE(order_item_id, position), UNIQUE(event_id, manual_code)
```

Only `ADMISSION` items issue a ticket. The model is `IssuedTicket`, because the catalogue already has `TicketType` and `TicketStatus`. A ticket's credential isn't stored: it's signed again from the ticket key its `key_id` names (decision 1060), the event and `key_id`, so a database backup can't forge one.

### Refunds

```
refund  organization_id, event_id, order_id, client_key, status, kind, reason, amount_minor, currency,
        include_fees, return_to_sale, ticket_ids, items, provider_refund_id, failure_reason, actor_name,
        finished_at, notice_sent_at     UNIQUE(order_id, client_key), UNIQUE(provider_refund_id)
```

`refund_run` is one per event: `status` (`RUNNING` or `FINISHED`), `attempt`, `started_by_name`. `refund.run_id` and `run_attempt` link the refunds it made. Progress and failures are read from those rows, never stored.

`status` is `PENDING`, `SUCCEEDED` or `FAILED`. `kind` is `FULL`, `ITEMS` or `AMOUNT`. `by_hand` marks a refund Mela's staff send from a wallet's merchant portal (decision 465); `hand_reference`, `handled_by_name` and `handled_at` say what they did, and `refund_sent_by_hand_named` holds a reference to who gave it. `client_key` comes from the browser, so a double click refunds once. `order.refunded_minor` only counts money that has gone, and `CHECK` constraints stop it passing `total_minor`, or `order_item.refunded_quantity` passing `quantity`. `order_item.pool_ids` keeps the pools one item drew from, so its place goes back to the right ones however the ticket has changed since. `order.version` moves on with each edit to the buyer, for `If-Match`.

### Ledger

Decision 463. What Mela owes each organiser, and what each owes Mela, for money that does not pass
through the organiser's own Stripe account:

```
ledger_entry  organization_id, currency, kind, amount_minor BIGINT signed, order_id, payout_id,
              source_key UNIQUE, memo, actor_id, occurred_at
```

`kind` is `SALE_PROCEEDS` (+, an order Mela collected, less everything Mela keeps),
`BOX_OFFICE_FEE` (-, Mela's fee on a door sale the organiser was paid for), `BOX_OFFICE_FEE_REVERSED`
(+, the same, given back when that sale is cancelled), `REFUND` (-, money given back on an order
Mela collected, less any of Mela's fee that went back with it; decision 465), `PAYOUT` (-, a payout
to the organiser's bank, as it is asked for; decision 466), `PAYOUT_RETURNED` (+, the same back, when
it is cancelled or the bank refuses it), `BOX_OFFICE_FEE_PAID` (+, door fees paid to Mela directly;
decision 470, recorded as a `fee_payment` with its reference and the sales it settled) or `ADJUSTMENT` (either sign, with a memo
and an actor). `ledger_entry_order_named` holds a payout's rows to a `payout_id` and an order's to an
`order_id`. `ledger_entry_sign` holds each kind's sign. `source_key` is `<KIND>:<source id>`,
so whatever writes a row, a confirmation, a webhook or a retry, writes it once. Rows are written
in the transaction that pays or cancels the order, and triggers refuse UPDATE, DELETE and TRUNCATE:
a balance is the sum of the rows and a mistake is put right by another row. An order is collected
by Mela when it names a provider and no account of the organiser's (`payment_account_id` null).
A Stripe order never appears here. Amounts are `BIGINT` because a festival's rupees pass an int.

### Organiser checks

Decision 464. One per organisation, before any rupee payout:

```
organizer_verification  organization_id PK, status, kind, legal_name, pan_number, registration_number,
                        address, phone, bank_name, bank_branch, account_name, account_number_sealed,
                        account_number_last4, review_note, submitted_at, reviewed_at, reviewed_by_id,
                        approved_at, version
verification_document   organization_id, kind, file_name, content_type, size_bytes, storage_key UNIQUE,
                        uploaded_at
```

`status` is `DRAFT`, `SUBMITTED`, `CHANGES_REQUESTED`, `APPROVED` or `REJECTED`. CHECKs hold a PAN
to nine digits, a submitted or approved check complete, a decision to a reviewer and a refusal or
request for changes to a note, and a document to JPEG, PNG or PDF of 10 MB or less. The account
number is sealed (`v1.` + nonce, tag and ciphertext, AES-256-GCM bound to the organisation) and
only its last four are ever read back. A document is a promise until `uploaded_at` is set, which
happens only when storage holds a file of the size signed for.

### Payouts

Decision 466. A payout to an organiser's bank, for money Mela collected:

```
payout  organization_id, currency, amount_minor BIGINT > 0, status, bank_name, bank_branch,
        account_name, account_number_sealed, account_number_last4, requested_by_name, requested_at,
        approved_by_name, approved_at, sent_at, paid_at, bank_reference, failed_at, failure_reason,
        cancelled_at, version
```

```
REQUESTED ──approve──▶ APPROVED ──bank file──▶ SENT ──paid──▶ PAID
    │                     │                      │
    └──cancel─────────────┴──────▶ CANCELLED     └──failed──▶ FAILED
```

The amount leaves the ledger (`PAYOUT`) when it is asked for and comes back (`PAYOUT_RETURNED`) if
it is cancelled or fails. Each move is `UPDATE … WHERE status = <from>`, so two staff can't make the
same one. `payout_state_recorded` holds each state to its own timestamp and, for `PAID`, a bank
reference. The account is copied from the approved check when an admin approves it; the number
stays sealed as on the check.

### Invoices

Decision 468. A buyer's invoice for a paid rupee order, in the organiser's name:

```
invoice_sequence  organization_id, series, fiscal_year ("2083/84"), last_number
                                                   PK (organization_id, series, fiscal_year)
invoice           organization_id, order_id, fiscal_year, number, kind, seller_name, seller_tax_number,
                  buyer_name, currency, tickets_minor, vat_rate_bp, vat_minor, fees_minor, total_minor,
                  issued_at                                   UNIQUE (organization_id, fiscal_year, number)
```

`kind` is `TAX_INVOICE` (VAT charged) or `INVOICE` (a PAN alone), and `invoice_kind_matches_vat`
holds it to the rate. `invoice_amounts` holds `total = tickets + fees` and the VAT inside the
tickets; `invoice_seller_pan` holds the number to nine digits. Triggers refuse UPDATE, DELETE and
TRUNCATE. One invoice per order (`UNIQUE (order_id, organization_id)`). An organisation's
`vat_number` is its PAN when it sells in rupees (decision 467).

`invoice_sequence` numbers every document an organisation issues, each on its own `series`
(`document_series`: `INVOICE` for invoices of both kinds, `RECEIPT` for a venue's receipts), from
1 in every fiscal year (decision 720). `DocumentNumbers.next` takes the next one with one `INSERT …
ON CONFLICT DO UPDATE … RETURNING` in the transaction that issues the document, so its row stays
locked until that commits and a rollback gives the number back.

### Attendees

`checkout_item.attendees` and `order_item.attendees` hold `{ position, name, email, sendTicket }` for each ticket the buyer named. `resolveAttendees` refuses a line, a position or a duplicate that doesn't match what's paid for, so an attendee can only describe a ticket. Tickets copy them when they're issued: `ticket.attendee_name` and `attendee_email`, which are empty for the buyer, and which the order's `version` guards when an organiser edits them. `attendee_email_requested` with no `attendee_email_sent_at` is what a worker sends. `ticket.name` is still the ticket type's name.

### Guests

A guest is an `order` with `kind = 'GUEST'`: no checkout, every amount 0, one item, and ordinary issued tickets (decision 235). `order_checkout_unless_guest` and `order_guest_is_free` are CHECK constraints. `guest_note` is the organiser's note, `send_email` false stops the first email, and `guest_import_id` points at the upload it came from. A revoked guest is `CANCELLED`, and the guest list reads it as revoked.

```
guest_import  organization_id, event_id, client_key, file_name, guests, tickets, skipped, send_email, actor_name
              UNIQUE(event_id, client_key)
```

One row per confirmed upload, written in the same transaction as its guests, so a repeated confirm returns it. The `guests` module owns it, and reaches guest orders through `GuestOrdersRepository` in `orders`.

### Issues

```
issue          organization_id, event_id, order_id, reference, kind, status, priority, source,
               summary, details, item, location, happened_when, reporter_name, reporter_email,
               reporter_phone, link_version, assignee_id, assignee_name, related_issue_id,
               needs_reply, version, last_activity_at, resolved_at, created_at, updated_at
               UNIQUE(reference)
issue_message  organization_id, event_id, issue_id, author_type, author_id, author_name, body,
               is_internal, created_at
```

An attendee's report about one event, owned by the `issues` module (decision 264). `kind` is `LOST_ITEM`, `FOUND_ITEM`, `SAFETY`, `ACCESSIBILITY`, `TICKETS_ENTRY`, `FACILITIES` or `OTHER`. `source` is `BUYER` when the reporter proved an order with its token, `PUBLIC` from the event page, or `STAFF` for something the team logged, such as an item handed in, which has no reporter or link. `SAFETY` starts `URGENT`, everything else `NORMAL`, and the team can change it. `reference` is `IR-` and six characters from the order code alphabet, and is what the reporter quotes. `happened_when` is free text in the reporter's words, because "around 9pm on Saturday" is what people know, and a typed time would need a timezone guess.

The reporter follows it at `/issues/:reference#token`. The token is an HMAC of the issue's id and `link_version`, signed with `TICKET_SIGNING_SECRET` like order links, so every email can rebuild it, nothing secret is stored, and raising `link_version` replaces a link that leaked. `needs_reply` is true when the reporter wrote last, and false once the team replies. `related_issue_id` links a lost report to a found item at the same event, both ways. `version` guards edits with `If-Match`, as orders do.

`issue_message` is the thread. `author_type` is `REPORTER`, `STAFF` or `SYSTEM`. Internal notes, assignment and priority changes are `is_internal` and never reach the reporter, while status changes are `SYSTEM` lines both sides see. Both tables carry `event_id`, so the tenant client limits door staff to their events.

### Ticket lookups

`ticket_lookup` holds one live code per contact and purpose: `contact_hash`, `code_hash`, `attempts`, `expires_at`, `created_at`. It has no `organization_id`, because a buyer's orders cross organisations, and the code proves the contact: an email address, or a mobile proved at checkout (decision 455). Both values are HMACs, the code's tied to its contact; an email's hash is what it was before phones, so a code sent across a deploy still works. Rows go when used, and expired ones are removed on the next request. A buyer is found across organisations by `order_buyer_email_idx`, `checkout_email_idx`, `issue_reporter_email_idx`, and the partial `order_verified_phone_idx` and `checkout_verified_phone_idx`, which hold only proved numbers.

`user.phone_number` (unique, E.164) and `phone_number_verified` are Better Auth's phone-number plugin's: the mobile a buyer signs in with by texted code (decision 1034). An account made by a mobile has a placeholder `<digits>@phone.invalid` address, never confirmed, so it reaches nothing. `buyer_contact` holds what a buyer account proved (ADR 0012, decision 1033): `user_id`, `kind` (`EMAIL` or `PHONE`), `value` (an address in lower case or a mobile in E.164, as orders keep them) and `proved_at`. Unique on (`kind`, `value`), so one account holds a contact at a time, and proving it on another moves it. Gone with its user. The account's own sign-in address and mobile count once verified and have no row. Orders are found through it by the same `buyerOrdersWhere` Find my tickets uses, so a number merely typed on an order reaches nothing.

### Order timeline

```
order_event  organization_id, order_id, type, actor_name, data, occurred_at
```

One row for each thing that happened to an order, written in the same transaction as the change. Emails are written after they send, with the address they went to. `data` holds strings the type needs, such as an amount or which fields changed, and never a changed value or an answer. `actor_name` is the buyer for `ORDER_PLACED`, the team member acting, or Mela for what happened by itself. Unlike `audit_log`, everyone who can read an order reads this, so it stays free of IP addresses. Orders from before this table have a timeline pieced together by its migration, where earlier resends show as one email. Erasure is the one thing that rewrites these rows: it scrubs the erased person out of `actor_name` and out of every string in `data` — the address an email went to is written down here — and adds a `BUYER_DATA_ERASED` entry so the organiser can see why the name changed (decision 319).

### Reliability tables

```
outbox_event     id, topic, payload, created_at, published_at
webhook_event    provider, provider_event_id, event_type, account_id, status, received_at, processed_at   UNIQUE(provider, provider_event_id)
payment_account  organization_id, stripe_account_id, charges_enabled, payouts_enabled, details_due   UNIQUE(organization_id), UNIQUE(stripe_account_id)
audit_log        organization_id, actor_id, actor_name, actor_email, action, target_id, target_label, before, after, ip, created_at
```

**There is no `idempotency_key` table, and this page used to list one.** Nothing needed it. Replay
safety on the way *in* is `UNIQUE(provider, provider_event_id)` on `webhook_event`, with the
handler acting only on a row it inserted itself. On the way *out*, every Stripe mutation carries a
key derived from the thing it is doing — `checkout-payment-{checkoutId}-{attempt}`,
`refund-{refundId}`, `cancel-payment-{paymentReference}` — so the key is reproducible from the
entity rather than stored against a request, and re-pricing a basket bumps `payment_attempt` so
the next charge gets a new one. See `modules/payments/infrastructure/stripe-gateway.ts`.

`audit_log` and financial tables are append-only. For `audit_log`, triggers refuse UPDATE, DELETE and TRUNCATE for every role, because locally there's only one database role. Application roles will also lose those grants when roles are separated at the release gate.

`AuditLog.record` in `core/audit` writes an entry in the caller's transaction, so an action and its entry succeed or fail together. The actor is set by `PolicyGuard`, and recording with no actor throws. The actor's name and email are copied, and there are no foreign keys, because history must outlive what it describes. `before` and `after` hold short strings chosen by each caller, never whole rows, so tokens and option answers can't reach the log.

### Gates and door staff

```
gate         organization_id, event_id, name, ticket_type_ids, position, archived_at
event_staff  organization_id, event_id, user_id, gate_ids, assigned_by_name   UNIQUE(event_id, user_id)
```

```
allocation   organization_id, event_id, ticket_type_id, user_id, quantity, sold
             UNIQUE(event_id, user_id, ticket_type_id), CHECK(0 <= sold <= quantity)
```

An allocation is places of one ticket set aside for one member to sell at the box office (decision 457), owned by `box-office`. What is left of it, `quantity - sold`, sits on each of the ticket's pools as `allocated`. A member given an allocation is put on the event's staff, so the event scope above lets them reach it. The Seller role is event-scoped like door staff and can do nothing but sell.

An event with no gates has one way in. Once it has gates, every scan names one, and `ticket_type_ids` says which tickets may use it, with none meaning all. A gate is archived, not deleted, because scans name it. `event_staff` belongs to `organizations`, because it limits a member. Door staff with no row see no event at all: the policy guard refuses any route under an unassigned event, and the tenant client adds `event_id IN (...)` to every event-owned model listed in `EVENT_SCOPED_FIELDS`, so lists can't leak one either. Empty `gate_ids` means any gate. Other roles need no row.

### Scanning

```sql
CREATE UNIQUE INDEX one_admission_per_ticket
  ON scan (ticket_id, occurrence_id)
  WHERE result = 'ADMITTED' AND voided_at IS NULL;
```

Multi-day tickets get one admission per occurrence or day, as the ticket type defines. `result` also records turned-away attempts on real tickets, `method` is `QR` or `MANUAL`, and an undone entry sets `voided_at` and `voided_by_name`. A code that isn't a real ticket leaves no row.

A ticket admits `ticket.admits` people (CHECK 1 to 30, default 1), and a scan records the `people` it let in (CHECK at least 1). The trigger `scan_people_within_admits` holds a scan's `people` within its ticket's `admits`, and `ticket_admits_cover_admissions` keeps a ticket's `admits` above its live admissions' people. Every ticket is 1 except a palace household's pass (P2c, decision 930), which is still one admission an occurrence: late arrivals add to that admission's `people`. Arrivals are `people` summed over live admissions.

### A person's own choices

`user_preference` (identity, decisions 845 and 846) holds what a person chose for themselves,
apart from any organisation: `start_page` (`HOME`, `EVENTS`, `CALENDAR`, `BOOKINGS`), where
signing in lands, and `emails_off`, the `notification_kind`s they switched off (`URGENT_ISSUE`,
`PUBLISH_FAILED`, `REFUNDS_OWED`, `PAYOUT_SENT`). No row is every default, and only what is off is
stored, so a kind added later starts on for everyone. `pushes_off` does the same for the pushes
to Mela Business (`push_kind`: `NEW_ENQUIRY`, `PAYMENT_DUE`, `MORNING_FUNCTIONS`, decision 1001) and
Mela (decision 1050; `PLAN_DUE`, a function's tasks coming due, decision 1116).
One row per user, its primary key the user's id, deleted with the account's other personal data.
The dashboard's language stays on `user`, and the theme in the browser.

### Phones that take pushes

`device` (notifications, decision 1001) is one app on one phone that can be pushed, for one
signed-in session: `session_id` (unique, `ON DELETE CASCADE`, so signing out anywhere removes it),
`user_id`, `app` (`BUSINESS`, `MOBILE`), `platform` (`IOS`, `ANDROID`), `push_token` (CHECK: Expo's
`ExponentPushToken[...]` shape), `language` (CHECK `en` or `ne`), `created_at`, `last_seen_at`.
Unique on (`user_id`, `push_token`), so a person signed in twice on a phone is pushed once; several
accounts on one phone are several rows with one token. A token Expo calls dead goes for every row.

## State machines

Keep each transition in one domain function, with a test for every legal and illegal move.

### Order

**An order only exists once it is paid for.** Before that there is a `checkout`, which is a
separate table with its own states, and that is what holds capacity and expires. So `OrderStatus`
has four values and not eight:

```mermaid
stateDiagram-v2
  [*] --> PAID: checkout completed
  PAID --> PARTIALLY_REFUNDED
  PAID --> REFUNDED
  PARTIALLY_REFUNDED --> REFUNDED
  PAID --> CANCELLED
  PARTIALLY_REFUNDED --> CANCELLED: refused — refund the rest instead
  REFUNDED --> [*]
  CANCELLED --> [*]
```

`refundedStatus` in `apps/api/src/modules/orders/domain/order-refund-status.ts` is the one place
that decides between `PARTIALLY_REFUNDED` and `REFUNDED`, and `reversedStatus` beside it decides
what a reversal leaves. A partly refunded order cannot be cancelled (doc 20).

This diagram used to show `AWAITING_PAYMENT`, `PLAN_ACTIVE`, `DEFAULTED` and `EXPIRED`. None of
the four is in the schema or in `ORDER_STATUSES`: the first and last belong to a checkout, and
the middle two to payment plans, which are doc 12's Phase 5. When plans are built, they arrive as
their own states on their own table or as new members here, and this page changes with them.

### Ticket

| State | Meaning |
|---|---|
| `RESERVED` | **Nothing writes this yet.** It is in the enum for payment plans (doc 12's Phase 5): a ticket held on a plan, not yet valid for entry |
| `VALID` | Can be admitted |
| `VOID` | Refunded, cancelled or replaced |

Admission is derived from `scan` rows rather than stored on the ticket, so a scan history can never disagree with a status flag.

### Event discovery

Listing on Mela's own pages takes **both** the organiser asking and staff agreeing
(decision 307), which is why there are two columns rather than one state. `event.is_listed` is
the organiser's request, off by default; `EventDiscovery` is what staff decided.

```mermaid
stateDiagram-v2
  [*] --> PENDING: the organiser asks to be listed
  PENDING --> APPROVED: staff agree
  PENDING --> REJECTED: staff decline, with a reason
  APPROVED --> REJECTED: taken off the list later
  REJECTED --> APPROVED: on appeal
```

An event is on the public pages only while it is `APPROVED` **and** `is_listed`. Turning the
switch off un-lists it without troubling staff, and the review queue only ever shows events
somebody asked to have listed, so staff never see a private one.

### Discovery tables

Owned by the `discovery` module (decisions 520 to 528). Cities, venues and artists are shared by
every organiser, not tenant-owned; an event's lineup is.

| Table | Holds |
|---|---|
| `city` | Slug, English and Nepali names, country and timezone. Reference data written by the migration; staff edit them |
| `venue` | Slug, name, address and city. `merged_into_id` points at the venue it was merged into, and the slug keeps working |
| `artist` | Slug and name, with `merged_into_id` the same way |
| `event_artist` | An event's lineup in billing order: `(event_id, artist_id)`, a unique `position`, and `(event_id, organization_id)` → `event` |
| `event_listing` | One row per priced or featured event: the all-in `from_price_minor`, the cheapest paid `from_paid_price_minor` beside a free ticket (decision 788), when they were worked out (decision 523), and `featured_rank` |

`event` gains `city_id` and `venue_id`, which may be null, and `search_vector`, a stored generated
column (decision 522). `event.city` stays as the address line's town.

`organization` gains its public profile: `about` and up to five `profile_links` (decision 527).

`event_artist` is tenant-owned, so it is written through the organiser's transaction on the
tenant client, row by row because that client refuses `createMany`. Venues and artists are found
or made before it, on the platform client, as they belong to nobody (decision 532). Staff merges
forward one row to another with `merged_into_id` and never delete, so an old link still lands
(decision 533).

### Issue

```mermaid
stateDiagram-v2
  [*] --> OPEN
  OPEN --> IN_PROGRESS
  OPEN --> RESOLVED
  IN_PROGRESS --> RESOLVED
  OPEN --> CLOSED
  IN_PROGRESS --> CLOSED
  RESOLVED --> OPEN: reporter replies, or the team reopens
  CLOSED --> OPEN: the team reopens
```

`CLOSED` means no action, such as spam or a duplicate, and the reporter can't reply to it. `RESOLVED` sets `resolved_at`, and a reporter's reply reopens it. A first reply from the team moves an open issue to `IN_PROGRESS`.

### Booking (doc 22, decision 692)

```
ENQUIRY ──hold──▶ HELD ──quote accepted, advance covered (P1e, P1f)──▶ CONFIRMED ──a day after its date──▶ COMPLETED
   ▲               │ │
   └─release/lapse─┘ └─hold again: moves the hold
ENQUIRY, HELD or CONFIRMED ──cancel──▶ CANCELLED   (agreed: settled by its terms, P1g)
HELD or CONFIRMED ──change (new date, plates)──▶ the same state, re-quoted if the price changes
```

Blocks stand while HELD, CONFIRMED or COMPLETED. Releasing, lapsing or cancelling releases them in
the same transaction, and tells the waitlist of any slot now wholly free (decision 695).

### Instalment (planned, Phase 5: no such table yet)

`SCHEDULED → PROCESSING → PAID`, or `PROCESSING → FAILED → PROCESSING` during retries, ending in `ABANDONED` if retries run out. Instalments can also become `CANCELLED`.

## Indexes that matter

| Query | Index |
|---|---|
| Sweep expired holds | Partial on `hold(expires_at) WHERE status = 'ACTIVE'` |
| Due instalments | **(Planned, Phase 5)** Partial on `instalment(due_at) WHERE status = 'SCHEDULED'` |
| Outbox relay | Partial on `outbox_event(created_at) WHERE published_at IS NULL` |
| Order search | A case-insensitive match on buyer name, email and order code, served by a GIN trigram index on each column, in `pg_trgm` |
| The public listing | `occurrence(ends_at, starts_at)` for dates still to end, and the partial `event_listed_idx` on `event(city_id, event_type)` for what may be listed (decision 524) |
| Search | GIN on `event.search_vector`, and GIN trigram indexes on event, venue and artist names (decision 522) |

Order search reads code, email, phone and names, each with a trigram index; the phone's (`order_phone_idx`) came with decision 452, for buyers who gave only a number.

Partial indexes stay small because finished rows drop out.

## Multi-tenancy

Shared schema with `organization_id`.

**Protection layers:**

1. An authorization guard resolves the organization from the route and verifies membership.
2. Tenant context is stored in request-scoped CLS (`TenantContext`). `TenantPrismaService` adds the scope to every query, refuses models outside its list and operations it doesn't know, and throws if no tenant is set. Every table with `organization_id` is in one of two declared sets (`core/tenancy/tenant-models.ts`, decision 1066): `TENANT_MODELS`, which an organiser's routes reach only through it, and `PLATFORM_REACH`, each with the reason it is reached where no organiser is in context (a buyer's checkout, Stripe's webhooks, platform staff's queues); `scoping/scoped-models.spec.ts` fails on a table in neither, and decides every other model as an occasion's (below) or the platform's (`core/scoping/platform-models.ts`, with a reason each). Child tables use a composite foreign key that includes `organization_id`, so a row can't point at another tenant's parent. Every child table has one, and every other foreign key between tenant tables carries the tenant too (doc 14, decisions 299 and 413). The one exception is `issue.related_issue_id`, whose `SET NULL` can't be composite, so the issues service checks the event instead. `scan.result`, `scan.method` and `webhook_event.status` are text held by CHECK constraints, and `scan-vocabulary.spec.ts` keeps the scan lists in step with `SCAN_OUTCOMES`. `audit_log` and `platform_note` are the deliberate exceptions: both outlive the organisation they describe, so neither may hold a foreign key to it.
3. Lookup by id always includes `organization_id`, so a wrong tenant behaves like a missing record.
4. An automated test iterates through every tenant route and attempts cross-tenant access.

**A family's function is a second scope** (ADR 0013, K1.1): `OccasionGuard` reads the mobiles the
caller proved, by a family's proof or an account's (ADR 0014, decision 1124), and the live member
row one of them has, `OccasionContext` holds the function, and
`OccasionPrismaService` adds `occasion_id` to every query over `OCCASION_MODELS`
(`core/occasion-scope/occasion-models.ts`), refusing any other model. Both clients rewrite their
arguments with `core/scoping/scope-args.ts`. `Occasion` is the scope's root: its id is added beside
a caller's conditions, never over them, and it is created only through `PrismaService`, by
`occasions`, since there is no scope until it exists. `occasion-authorization.test.ts` tries every
`{occasionId}` route with no proof, a stranger's and another function's host.

PostgreSQL row-level security is a planned hardening step. It is deferred because `SET LOCAL` needs a transaction around each query, which adds pooling and performance cost that should be measured first.

## Migrations

- Prisma Migrate generates SQL. Hand-edit it for partial indexes, CHECK constraints and search vectors that Prisma cannot express.
- Follow expand and contract: add new, write both, backfill, switch reads, remove old. Never make a breaking change in one deploy.
- Run migrations in CI as a separate deploy step, before new code rolls out.
- Test each migration against a production-sized anonymised snapshot before launch.

## Invitations

`invitation` belongs to the `organizations` module, and only Better Auth's table shape is reused. `status` is `pending`, `accepted` or `revoked`, and expiry is worked out from `expires_at`. A partial unique index allows one pending invitation per address in an organisation.

`token_nonce` signs the link, as an HMAC of the invitation's id and nonce under `BETTER_AUTH_SECRET`. No token is stored, so a database backup can't produce a working link. A new nonce kills every earlier link. `email_sent_at` makes the email job safe to repeat, and clearing it lets a resend go out.

## Duplicating an event

A copy is always a new draft, from an event in any status. Details, categories, shared pools, tickets, add-on and release links, options and images come across, with every id replaced. Sold and held start at zero. Archived tickets, their dedicated pools and any links to them stay behind. The end and every ticket date move by the gap between the two starts.

`EventCopyRepository` writes it all in one transaction. Image files are copied first, because storage can't join a transaction, so a failure can leave an unused file but never a missing one.

## Promo codes

`promo_code` belongs to `promotions`, and is unique per event. `value` is basis points or minor units, by `discount_type`. `promo_code_ticket` limits it to some tickets, with no rows meaning every ticket, and its foreign keys include the event. `used` counts held and confirmed orders, and CHECK constraints keep it between zero and `max_uses`. `promo_redemption` has one live row per checkout, and stores a hash of the buyer's email, not the address. A checkout snapshots the code's terms, and an order keeps the code it used as text, which outlives the code.

`batch_name` marks codes generated together. They're ordinary codes in every other way.

Once used, a code's name and discount can't change and it can't be deleted, so reports stay true. Duplicating an event copies its codes with uses at zero and dates moved. A code limited to tickets that didn't carry over is dropped, or it would read as "every ticket". A batch stays behind, because it was handed out for one event.

## Event lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PUBLISHED: publish, if ready and not ended
  PUBLISHED --> DRAFT: unpublish, while nothing is sold or held
  PUBLISHED --> CANCELLED: cancel, until it ends
  DRAFT --> ARCHIVED: archive
  CANCELLED --> ARCHIVED: archive, once no order owes a buyer money
  PUBLISHED --> ARCHIVED: archive, after it ends
  ARCHIVED --> [*]
```

`events/domain/event-lifecycle.ts` holds the transitions and is the only place that decides them. Cancelled and archived events refuse edits. Every change moves `version` on and writes `event.<status>` to the outbox in the same transaction. Nothing consumes `event.cancelled`: refunding a cancelled event is a separate choice (doc 07).

`event_type`, `summary`, `minimum_age`, `refund_policy` and `refund_policy_details` sit on `event`. A null `refund_policy` means none has been chosen, and publishing refuses it.

## Prisma usage

- Prisma 7 uses a driver adapter, `@prisma/adapter-pg`, and `prisma.config.ts`. Confirm exact setup in Phase 0.
- Use the query API for normal CRUD.
- Use `$queryRaw`, `$executeRaw` or TypedSQL for capacity updates, reporting and search. Atomic conditional SQL is clearer and safer here than an ORM abstraction.
