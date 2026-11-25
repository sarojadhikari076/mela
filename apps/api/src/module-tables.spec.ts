/* eslint-disable max-lines -- one table of every module's tables and every exception's reason, which
   grows by a line a table: split, the ratchet would have two places to read and keep stale. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Boundary rule 2 from doc 05: **a module touches only its own tables**, so the module that owns
 * a state machine is the only one that drives it. Doc 14, decision 322.
 *
 * The rule is enforced in two strengths, because the two directions carry different risk:
 *
 * - **A foreign write is a state machine taken away from the module that owns it.** Those are
 *   listed one by one, with a reason, and the list is meant to stay empty.
 * - **A foreign read is a join.** Sometimes it is the honest shape — a refund run asks which
 *   orders it still owes, and moving that query into `orders` would push `refund.run_id` into a
 *   module that should never hear of it. Those are declared per table, with a reason.
 *
 * Both lists are checked for stale entries too, so an allowance cannot outlive the code that
 * needed it: fix a site and the test tells you to delete its line. That is what makes this a
 * ratchet rather than a rubber stamp.
 *
 * The model list comes from the Prisma schema, so a model added later is covered without touching
 * this file — it fails `owns exactly one module` until somebody decides whose it is.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const MODULES = join(HERE, 'modules');
const SCHEMA = join(HERE, '../../../packages/db/prisma/schema');

/**
 * Which module owns which table. The Prisma schema is filed by subject rather than by module, so
 * this cannot be derived from it: `IssuedTicket` and `TicketLookup` are declared in
 * `orders.prisma` and belong to `ticketing`, which is the module that issues, voids and looks up a
 * ticket.
 *
 * `privacy` owns nothing on purpose. It is the GDPR module (decisions 315 and 319): its whole job
 * is to reach every table that holds a buyer's words, which is why each one it touches is listed
 * below rather than waved through.
 */
const MODULE_TABLES: Record<string, readonly string[]> = {
  abroad: ['AbroadPage', 'Blessing'],
  audit: ['AuditLog'],
  bookings: [
    'Booking',
    'BookingAppointment',
    'BookingQuote',
    'BookingInstalment',
    'BookingPayment',
    'HallBlock',
    'Receipt',
    'WaitlistEntry',
  ],
  'box-office': ['Allocation'],
  catalog: [
    'OptionChoice',
    'OptionGroup',
    'TicketAddOn',
    'TicketCategory',
    'TicketType',
    'TicketTypeOptionGroup',
    'TicketTypePool',
  ],
  buyers: ['BuyerContact'],
  contacts: ['Contact'],
  checkin: ['Gate', 'Scan'],
  checkout: ['Checkout', 'CheckoutItem'],
  discovery: ['Artist', 'City', 'EventArtist', 'EventListing', 'Venue'],
  complaints: ['Complaint', 'ComplaintReply'],
  events: ['Event', 'Occurrence'],
  gifts: ['Gift', 'GivenGift'],
  guests: ['GuestImport'],
  hosts: ['BookingDelegate', 'FunctionEvent', 'Household'],
  identity: ['Account', 'Session', 'TwoFactor', 'User', 'UserPreference', 'Verification'],
  inventory: ['Hold', 'InventoryPool'],
  invoices: ['Invoice', 'InvoiceSequence'],
  issues: ['Issue', 'IssueMessage'],
  media: ['Media'],
  messaging: ['Message'],
  notifications: ['Device'],
  occasions: [
    'BudgetLine',
    'Ceremony',
    'Occasion',
    'OccasionMember',
    'OccasionVendor',
    'PlanTask',
    'VendorPayment',
  ],
  orders: ['Order', 'OrderAnswer', 'OrderEvent', 'OrderItem'],
  organizations: ['EventStaff', 'Invitation', 'Member', 'Organization'],
  // Writes through `orders`, `payouts` and `invoices`, and owns nothing (decision 1077).
  'paid-orders': [],
  payments: ['PaymentAccount', 'WebhookEvent'],
  places: ['District', 'LocalLevel', 'Province', 'Ward'],
  payouts: ['FeePayment', 'LedgerEntry', 'OrganizerVerification', 'Payout', 'VerificationDocument'],
  'platform-admin': ['PlatformAuditEntry', 'PlatformNote'],
  'platform-settings': [
    'AnnouncementDismissal',
    'OrganizationDailyUsage',
    'OrganizationFeeOverride',
    'OrganizationPolicy',
    'PlatformAnnouncement',
    'PlatformSetting',
    'PlatformViewGrant',
    'SaaitDate',
  ],
  privacy: [],
  promotions: ['PromoCode', 'PromoCodeTicket', 'PromoRedemption'],
  refunds: ['Refund', 'RefundRun'],
  ticketing: ['IssuedTicket', 'TicketLookup'],
  vendors: ['VendorInterest'],
  venues: [
    'BookingTerms',
    'Hall',
    'HallPart',
    'HallRent',
    'MenuPackage',
    'PeakPrice',
    'Shift',
    'VenueAddOn',
  ],
};

/** `core/outbox` owns the outbox, and `writeOutboxEvent` is how a module publishes to it. */
const CORE_TABLES = ['OutboxEvent'];

/**
 * A module writing another module's table. **This list should stay empty.** Every entry is a
 * module reaching into somebody else's state machine, and the fix is a method on the owner's
 * repository that takes the caller's transaction — `OrdersRepository.applyRefund` is the model.
 */
const FOREIGN_WRITES: Record<string, string> = {
  'platform-admin:User':
    'Disabling an account is a platform power over a person, not over a tenant, and `identity` ' +
    'has no concept of platform staff. Doc 03 gives this action to the console.',
  'privacy:Booking':
    'A palace family leaves their bookings by a number they proved (decision 801); the venue ' +
    'keeps the booking, its dates and its money.',
  'privacy:BookingInstalment': 'A payment schedule names who in the family pays each part.',
  'privacy:Checkout':
    'Erasure takes the buyer out of an abandoned checkout too (decision 319). The checkout ' +
    'module has no buyer-wide operation and should not grow one.',
  'privacy:CheckoutItem': 'The attendee answers on an abandoned checkout, for the same reason.',
  'privacy:Complaint':
    'A complaint to Mela carries the person’s name, address and number (decision 592).',
  'privacy:ComplaintReply': 'Staff may name the person in a reply, so it is scrubbed.',
  'privacy:Issue': 'A report carries the reporter’s own name and address (decision 315).',
  'privacy:IssueMessage': 'The reporter’s own words in a thread, scrubbed rather than blanked.',
  'privacy:IssuedTicket': 'The name printed on a ticket is the attendee’s.',
  'privacy:Order': 'The buyer’s name, address and phone on the order itself.',
  'privacy:OrderAnswer': 'Checkout answers, including the sensitive ones.',
  'privacy:OrderEvent': 'An address can appear in the timeline’s stored data.',
  'privacy:OrderItem': 'Attendee names are a JSON column on the item.',
  'privacy:User':
    'A buyer with no team membership has their account erased with their orders; one who is on ' +
    'a team keeps it, which doc 20 records.',
  'privacy:Occasion': 'A function its number hosts is the family’s own plan; erasure deletes it.',
  'privacy:OccasionMember': 'A number’s place on others’ functions goes with it on erasure.',
  'privacy:VendorInterest': 'A waitlist row is the vendor’s alone, so erasure deletes it (1104).',
};

/**
 * A module reading another module's table. Each one is a join that would cost more to move than
 * it costs to declare, and each says why.
 */
const FOREIGN_READS: Record<string, string> = {
  'bookings:Organization':
    'A receipt and a reminder name the venue, and a payment is in its currency (decision 723).',
  'box-office:Order':
    'A retried sale finds the order its key made, and the takings report sums box office orders ' +
    'by seller and by how they were paid (decision 456). Writes go through `OrdersRepository`.',
  'box-office:OrderItem': 'The tickets in each seller’s takings, in the same statement.',
  'box-office:User': 'The takings name each seller, and an allocation names who it is for.',
  // Mela's pushes (decision 1050): who hears what is the buyers module's, as only it knows which
  // accounts reach which contacts. Reads only, by the ids the outbox named.
  'buyers:Booking': 'A family’s pushes go to whoever proved its host’s number.',
  'buyers:Event': 'A push names the event it is about.',
  'buyers:Household': 'A household’s answer names it in its host’s push.',
  'buyers:Issue': 'A reply to a report reaches the account it came from (decision 1049).',
  'buyers:Order':
    'A push about an order or an event reaches the accounts behind each order’s contacts, as ' +
    '`/v1/account/orders` reaches them.',
  'buyers:User': 'The accounts that sign in with a contact, proved, which it reaches.',
  'checkin:IssuedTicket':
    'A scan is a decision about a ticket, so the gate reads the ticket it is admitting.',
  'checkin:Occurrence': 'Which day the person arrived on, for the entry window (decision 320).',
  'invoices:Event':
    'The entertainment-tax report taxes each event’s admissions, so it names the event (469).',
  'invoices:Occurrence': 'The report lists events by their first show, in the same statement.',
  'invoices:OrderItem':
    'Entertainment tax is on admissions alone, so the report sums the admission lines of paid ' +
    'orders, less those given back, and leaves add-ons and merchandise out.',
  'invoices:Order':
    'An invoice is issued for an order in the transaction that pays it, from the order’s own ' +
    'amounts and the organiser’s PAN (decision 468), and its PDF lists the order’s lines.',
  'invoices:Organization':
    'The seller on an invoice is the organiser, by the name and PAN it has as the order is paid.',
  'identity:Member':
    'A code signs in only an account on no team (decision 1034), so it can never stand in for a ' +
    'team member’s password and two-step. One count, as the session starts.',
  'discovery:Event':
    'The public listing and search read events across every organiser: what is listed, its name, ' +
    'its search column and where it is (decisions 524 and 525). Writes stay with `events`.',
  'discovery:Occurrence': 'A card is an event at its next date, and the listing pages by it.',
  'discovery:Organization':
    'What may be listed depends on the organiser not being suspended, and the organiser page is ' +
    'their public profile (decision 526). Writes to the profile go through `organizations`.',
  'orders:Event': 'An order belongs to an event, and every order list shows the event it is on.',
  'orders:IssuedTicket':
    'The attendee list and its CSV are a reading of an order by its tickets, and the guest list ' +
    'counts the places an order holds. Reads only: the writes moved to `TicketsRepository`.',
  'orders:Occurrence': 'Sensitive answers are deleted once the event is over (doc 09).',
  'occasions:Booking':
    'A palace booking’s function is the family’s only while one of its bookings is (decision ' +
    '1118): the bookings’ status, by the function’s id, for the plan’s morning push.',
  'orders:Organization':
    'The console’s door fees owed (decision 470) name each organisation beside its total, in one ' +
    'statement grouped by organisation and currency.',
  'organizations:User': 'The team list shows the person behind each membership.',
  'organizations:Event':
    'Tickets stay on while a published event is to come (670), and `events` sits above us.',
  // The readiness read model (decision 765): counts only, for the steps to a first sale.
  'organizations:Booking':
    'Readiness: a first booking ends the setup steps; and a venue keeps its currency while a ' +
    'booking stands (1066).',
  'organizations:BookingTerms': 'Readiness: whether a venue has set its booking terms.',
  'organizations:Hall': 'Readiness: whether a venue has a hall.',
  'organizations:MenuPackage': 'Readiness: whether a venue has a price card.',
  'organizations:Order': 'Readiness: a first order ends the setup steps.',
  'organizations:OrganizerVerification': 'Readiness: whether Mela has checked a rupee payee.',
  'organizations:PaymentAccount': 'Readiness: whether Stripe takes charges for it.',
  'organizations:TicketType': 'Readiness: whether an event has a ticket.',
  'organizations:Payout': 'Deleting an account waits for a payout on its way (decision 767).',
  'complaints:Organization':
    'The console names the organiser behind a complaint’s order (decision 501).',
  'platform-settings:Organization':
    'A notice to one currency is matched on the organisation’s own currency (decision 500).',
  'payments:Organization': 'A payout account hangs off the organisation that owns it.',
  'catalog:Allocation':
    'Which pools a ticket draws on is fixed once places were counted against it (decision 628), ' +
    'and a box office allocation counts places on those pools.',
  'catalog:Order':
    'The same, for an order: its places were counted on the pools as they were, and a new limit ' +
    'would start counting from nothing.',
  'payouts:Event':
    'A cancelled event’s proceeds stay held until its buyers have their money back, whenever it ' +
    'would have ended (decision 622), so the balance reads each event’s status in the same statement.',
  'payouts:Refund':
    'A refund asked for and not yet sent, such as a rupee refund staff send by hand, is money a ' +
    'payout must leave alone (decision 622). Read only: refunds move through their own saga.',
  'payouts:Occurrence':
    'Proceeds are held until a number of days after their event’s last night (decision 463), ' +
    'so the balance reads when each event ends, in the same statement.',
  'payouts:Organization':
    'The console names whose check it is, and links to the organisation (decision 464).',
  'payouts:Order':
    'A ledger row names its order: the balance groups proceeds by the event they came from, and ' +
    'the statement shows the order’s code. Writes to the ledger come from the order’s own ' +
    'transaction, through `LedgerService`.',
  'platform-admin:Account':
    '`pnpm platform:grant` runs without Nest, so it counts the sign-in methods itself and refuses an ' +
    'account made by a code, as `SignInMethodPolicy` does in the console (decision 1058).',
  'platform-admin:Event': 'The console searches and lists events across every organisation.',
  'platform-admin:Issue': 'Urgent attendee reports on the overview.',
  'platform-admin:IssuedTicket': 'Tickets issued, as a platform health figure.',
  'platform-admin:Order': 'Order search across the platform, and a person’s orders.',
  'platform-admin:Organization': 'The console is a list of organisations before anything else.',
  'platform-admin:OutboxEvent': 'Queue depth and failures, for whoever is on call.',
  'platform-admin:PaymentAccount': 'How many organisers can actually take money.',
  'platform-admin:Refund': 'Refunds in flight, as a platform figure.',
  'platform-admin:Session': 'When a person last signed in, for support.',
  'platform-admin:User': 'People search across the platform.',
  'privacy:Booking': 'A palace family’s bookings, by the number they proved (decision 801).',
  'privacy:Checkout': 'The export covers an abandoned checkout’s answers.',
  'privacy:Complaint': 'Finding the complaints an address or number made, to erase the person.',
  'privacy:Contact': 'The account’s own copy holds the households it keeps to invite (1126).',
  'privacy:Issue': 'Reports the address raised, with the reporter’s own words.',
  'privacy:IssueMessage': 'The reporter’s messages in those threads.',
  'privacy:Order': 'The export is the buyer’s orders before anything else.',
  'privacy:OrderEvent': 'Reading the timeline to find the addresses in it.',
  'privacy:User': 'Whether the address has an account, and whether it is on a team.',
  'privacy:OccasionMember': 'The export lists the functions a proved number belongs to.',
  'privacy:VendorInterest': 'The export covers a vendor’s waitlist row, by its number (1104).',
  'refunds:Event': 'A bulk refund is for a cancelled event, so the run reads the event’s state.',
  'refunds:Order':
    'Which orders a run still owes, and how much. Moving these into `orders` would put ' +
    '`refund.run_id` and `refund.run_attempt` in a module that must not know refunds exist.',
};

const PRISMA_WRITES =
  'create|createMany|createManyAndReturn|update|updateMany|upsert|delete|deleteMany';
const PRISMA_READS =
  'findUnique|findUniqueOrThrow|findFirst|findFirstOrThrow|findMany|count|aggregate|groupBy';

function readModels(): { model: string; table: string }[] {
  return readdirSync(SCHEMA)
    .filter((name) => name.endsWith('.prisma'))
    .flatMap((name) =>
      readFileSync(join(SCHEMA, name), 'utf8')
        .split(/^model /m)
        .slice(1)
        .flatMap((block) => {
          const model = /^([A-Za-z]+) \{/.exec(block)?.[1];
          const table = /@@map\("([a-z_]+)"\)/.exec(block)?.[1];

          return model && table ? [{ model, table }] : [];
        }),
    );
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);

    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }

    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

type Access = { reads: Set<string>; writes: Set<string> };

/** Every table a module's code names, through the Prisma client or in raw SQL. */
function accessesIn(dir: string, models: { model: string; table: string }[]): Access {
  const reads = new Set<string>();
  const writes = new Set<string>();

  for (const file of sourceFiles(dir)) {
    const text = readFileSync(file, 'utf8');

    for (const { model, table } of models) {
      const client = `\\.${model[0]?.toLowerCase() ?? ''}${model.slice(1)}\\.`;

      if (new RegExp(`${client}(${PRISMA_WRITES})\\b`).test(text)) {
        writes.add(model);
      }

      if (new RegExp(`${client}(${PRISMA_READS})\\b`).test(text)) {
        reads.add(model);
      }

      // Raw SQL names the table, not the model. Only known tables count, so `FOR UPDATE SKIP
      // LOCKED` and the like cannot be mistaken for one.
      const named = `"?${table}"?\\b`;

      if (new RegExp(`\\b(?:UPDATE|INSERT\\s+INTO|DELETE\\s+FROM)\\s+${named}`, 'i').test(text)) {
        writes.add(model);
      }

      if (new RegExp(`\\b(?:FROM|JOIN)\\s+${named}`, 'i').test(text)) {
        reads.add(model);
      }
    }
  }

  return { reads, writes };
}

describe('module table ownership', () => {
  const models = readModels();
  const owner = new Map<string, string>();

  for (const [module, tables] of Object.entries(MODULE_TABLES)) {
    for (const table of tables) {
      owner.set(table, module);
    }
  }

  for (const table of CORE_TABLES) {
    owner.set(table, 'core');
  }

  it('finds the schema it is judging', () => {
    expect(models.length).toBeGreaterThan(40);
    expect(models).toContainEqual({ model: 'IssuedTicket', table: 'ticket' });
  });

  it('gives every model in the schema exactly one owning module', () => {
    const unowned = models.filter(({ model }) => !owner.has(model)).map(({ model }) => model);

    expect(unowned).toEqual([]);
  });

  it('claims no table the schema does not declare', () => {
    const declared = new Set(models.map(({ model }) => model));
    const invented = [...owner.keys()].filter((table) => !declared.has(table));

    expect(invented).toEqual([]);
  });

  it('names a module that exists for every claim', () => {
    const present = new Set(readdirSync(MODULES));
    const missing = Object.keys(MODULE_TABLES).filter((module) => !present.has(module));

    expect(missing).toEqual([]);
  });

  it('covers every module in the tree', () => {
    const unclaimed = readdirSync(MODULES).filter((module) => !(module in MODULE_TABLES));

    expect(unclaimed).toEqual([]);
  });

  const measured = Object.keys(MODULE_TABLES).map((module) => ({
    module,
    ...accessesIn(join(MODULES, module), models),
  }));

  it('lets no module write another module’s table undeclared', () => {
    const undeclared = measured.flatMap(({ module, writes }) =>
      [...writes]
        .filter((table) => owner.get(table) !== module)
        .map((table) => `${module}:${table}`)
        .filter((key) => !(key in FOREIGN_WRITES)),
    );

    expect(undeclared.sort()).toEqual([]);
  });

  it('lets no module read another module’s table undeclared', () => {
    const undeclared = measured.flatMap(({ module, reads }) =>
      [...reads]
        .filter((table) => owner.get(table) !== module)
        .map((table) => `${module}:${table}`)
        .filter((key) => !(key in FOREIGN_READS)),
    );

    expect(undeclared.sort()).toEqual([]);
  });

  it('keeps no allowance the code has stopped needing', () => {
    const live = new Set(
      measured.flatMap(({ module, reads, writes }) => [
        ...[...writes].map((table) => `write ${module}:${table}`),
        ...[...reads].map((table) => `read ${module}:${table}`),
      ]),
    );
    const stale = [
      ...Object.keys(FOREIGN_WRITES).map((key) => `write ${key}`),
      ...Object.keys(FOREIGN_READS).map((key) => `read ${key}`),
    ].filter((key) => !live.has(key));

    expect(stale.sort()).toEqual([]);
  });

  it('gives every allowance a reason worth reading', () => {
    const thin = [...Object.entries(FOREIGN_WRITES), ...Object.entries(FOREIGN_READS)]
      .filter(([, reason]) => reason.length < 30)
      .map(([key]) => key);

    expect(thin).toEqual([]);
  });

  it('leaves the order state machine with orders', () => {
    const refunds = measured.find(({ module }) => module === 'refunds');
    const ticketing = measured.find(({ module }) => module === 'ticketing');

    // Neither writes `order`: refunds and ticketing change an order only through `orders`.
    expect([...(refunds?.writes ?? [])].sort()).toEqual(['Refund', 'RefundRun']);
    expect([...(ticketing?.writes ?? [])].sort()).toEqual(['IssuedTicket', 'TicketLookup']);
  });
});
