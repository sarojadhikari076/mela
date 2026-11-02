// Doc 12's M1 exit test: however many buyers race for the last ticket, one of them gets it.
// Run with `pnpm load:oversell`, which needs `pnpm dev` running. Sign-in uses the seeded admin,
// so this must only ever point at a local stack. Docker Desktop's bridge drops connections above
// about 100 at once, so larger bursts need k6 on the host, or they measure the bridge.
import { check } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import http from 'k6/http';
import exec from 'k6/execution';

const API = __ENV.API_URL ?? 'http://host.docker.internal:4000';
const ORIGIN = 'http://localhost:3001';
const BUYERS = Number(__ENV.BUYERS ?? 100);
const CAPACITY = Number(__ENV.CAPACITY ?? 1);
const JSON_HEADERS = { 'Content-Type': 'application/json' };

const held = new Counter('tickets_held');
const refused = new Counter('tickets_refused');
const failed = new Counter('unexpected_responses');
const holdTime = new Trend('hold_duration', true);

export const options = {
  scenarios: {
    buyers: { executor: 'per-vu-iterations', vus: BUYERS, iterations: 1, maxDuration: '2m' },
  },
  thresholds: {
    tickets_held: [`count==${CAPACITY}`],
    tickets_refused: [`count==${BUYERS - CAPACITY}`],
    unexpected_responses: ['count==0'],
  },
};

function asAdmin(path, body, extra = {}) {
  const response = http.post(`${API}${path}`, body && JSON.stringify(body), {
    headers: { ...JSON_HEADERS, Origin: ORIGIN, ...extra },
  });

  if (response.status >= 300) {
    exec.test.abort(`${path} answered ${response.status}: ${response.body}`);
  }

  return response.json();
}

export function setup() {
  asAdmin('/v1/auth/sign-in/email', { email: 'admin@ticketpulse.com', password: 'Admin@123' });

  const [organization] = http.get(`${API}/v1/organizations`).json().items;
  const base = `/v1/organizations/${organization.id}/events`;
  const event = asAdmin(base, {
    name: `E2E Load ${Date.now()}`,
    description: 'A load test.',
    venueName: 'Nowhere',
    venueAddress: '1 Test Road',
    city: 'Bristol',
    timezone: 'Europe/London',
    refundPolicy: 'UP_TO_7_DAYS',
    startsAt: '2032-07-02T15:00:00.000Z',
    endsAt: '2032-07-02T22:00:00.000Z',
  });
  const category = asAdmin(`${base}/${event.id}/ticket-categories`, {
    name: 'General',
    description: '',
  });
  const ticket = asAdmin(`${base}/${event.id}/ticket-types`, {
    categoryId: category.id,
    name: 'Last Ticket',
    description: '',
    itemType: 'ADMISSION',
    saleMode: 'STANDALONE',
    visibility: 'PUBLIC',
    kind: 'FREE',
    priceMinor: 0,
    currency: 'GBP',
    ownCapacity: CAPACITY,
    poolIds: [],
    salesStartsAt: null,
    salesEndsAt: null,
    validFrom: null,
    validUntil: null,
    releaseAfterId: null,
    minPerOrder: 1,
    maxPerOrder: 1,
    maxPerParent: null,
    minimumAge: null,
    parentIds: [],
    optionGroupIds: [],
    imageId: null,
  });
  const { version } = http.get(`${API}${base}/${event.id}`).json();

  asAdmin(`${base}/${event.id}/publish`, null, { 'If-Match': String(version) });

  const cookies = http.cookieJar().cookiesForURL(API);
  const cookie = Object.entries(cookies)
    .map(([name, [value]]) => `${name}=${value}`)
    .join('; ');

  return { slug: event.slug, ticketTypeId: ticket.id, eventPath: `${base}/${event.id}`, cookie };
}

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
}

export default function ({ slug, ticketTypeId }) {
  http.cookieJar().clear(API);

  const hold = http.post(
    `${API}/v1/checkouts`,
    JSON.stringify({
      eventSlug: slug,
      clientKey: uuid(),
      lines: [{ ticketTypeId, quantity: 1, choiceIds: [] }],
    }),
    {
      headers: JSON_HEADERS,
      responseCallback: http.expectedStatuses(201, 409),
      jar: new http.CookieJar(),
    },
  );

  holdTime.add(hold.timings.duration);

  if (hold.status === 409) {
    refused.add(1);
    return;
  }

  if (hold.status !== 201) {
    failed.add(1);
    return;
  }

  held.add(1);

  const { id, token } = hold.json();
  const params = {
    headers: { ...JSON_HEADERS, 'x-checkout-token': token },
    jar: new http.CookieJar(),
  };
  const details = http.patch(
    `${API}/v1/checkouts/${id}`,
    JSON.stringify({
      firstName: 'Load',
      lastName: 'Test',
      email: 'load-test@example.com',
      phone: '07700900123',
      addressLine1: '1 Test Road',
      addressLine2: '',
      city: 'Bristol',
      postcode: 'BS1 5TR',
      country: 'GB',
      ageConfirmed: false,
      answers: [],
    }),
    params,
  );
  const payment = http.post(`${API}/v1/checkouts/${id}/payment`, null, params);

  if (
    !check(payment, {
      'the winner gets an order': (r) => r.status === 200 && r.json('orderCode'),
    }) ||
    details.status !== 200
  ) {
    failed.add(1);
  }
}

/** Reads what the database ended up with, because a counter in this script proves nothing. */
export function teardown({ eventPath, cookie }) {
  const params = { headers: { Cookie: cookie } };
  const { items } = http.get(`${API}${eventPath}/ticket-types`, params).json();
  const sales = http.get(`${API}${eventPath}/sales`, params).json();
  const {
    capacity,
    sold,
    held: stillHeld,
  } = items.find(({ name }) => name === 'Last Ticket').stock;

  console.log(`capacity ${capacity}, sold ${sold}, held ${stillHeld}, orders ${sales.orderCount}`);

  if (sold !== CAPACITY || sales.orderCount !== CAPACITY || sold + stillHeld > capacity) {
    exec.test.abort(`Oversold or lost a sale: sold ${sold}, orders ${sales.orderCount}`);
  }
}
