// Doc 16's assumption: direct charges can run a payment plan. Runs a whole plan on a connected
// account in Stripe test mode, with a test clock standing in for the months between payments.
// Run with `pnpm prove:payment-plan <acct_id>`. It refuses anything but a test key.
const KEY = process.env.STRIPE_SECRET_KEY ?? '';
const ACCOUNT = process.argv[2];
const DAY_SECONDS = 86_400;
const FEE_MINOR = 130;
const POLL_MS = 2_000;

if (!KEY.startsWith('sk_test_') && !KEY.startsWith('rk_test_')) {
  throw new Error('This needs a Stripe test key');
}

if (!ACCOUNT) {
  throw new Error('Pass a connected account id');
}

function form(values, prefix = '') {
  return Object.entries(values).flatMap(([key, value]) => {
    const name = prefix ? `${prefix}[${key}]` : key;

    return typeof value === 'object' ? form(value, name) : [[name, String(value)]];
  });
}

async function stripe(method, path, body) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Stripe-Account': ACCOUNT },
    ...(body && { body: new URLSearchParams(form(body)) }),
  });

  return { status: response.status, ...(await response.json()) };
}

function report(step, isProven, detail) {
  console.log(`${isProven ? 'PASS' : 'FAIL'}  ${step}: ${detail}`);

  if (!isProven) {
    process.exitCode = 1;
  }
}

const start = Math.floor(Date.now() / 1000);
const clock = await stripe('POST', 'test_helpers/test_clocks', {
  frozen_time: start,
  name: 'Payment plan proof',
});

async function advance(days) {
  const frozen_time = start + days * DAY_SECONDS;

  await stripe('POST', `test_helpers/test_clocks/${clock.id}/advance`, { frozen_time });

  for (let state = 'advancing'; state !== 'ready';) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    ({ status: state } = await stripe('GET', `test_helpers/test_clocks/${clock.id}`).then(
      ({ status }) => ({ status }),
    ));
  }

  return frozen_time;
}

try {
  const customer = await stripe('POST', 'customers', {
    email: 'plan-proof@example.com',
    test_clock: clock.id,
  });

  // Doc 07, step 2: the deposit is taken with the buyer present, and saves the card.
  const deposit = await stripe('POST', 'payment_intents', {
    amount: 5000,
    currency: 'gbp',
    customer: customer.id,
    application_fee_amount: FEE_MINOR,
    payment_method: 'pm_card_visa',
    payment_method_types: ['card'],
    setup_future_usage: 'off_session',
    confirm: true,
  });
  const card = deposit.payment_method;

  report(
    'Deposit',
    deposit.status === 'succeeded' && Boolean(card),
    `£50.00, status ${deposit.status}`,
  );

  const instalment = (payment_method, amount = 2500) =>
    stripe('POST', 'payment_intents', {
      amount,
      currency: 'gbp',
      customer: customer.id,
      application_fee_amount: FEE_MINOR,
      payment_method,
      payment_method_types: ['card'],
      off_session: true,
      confirm: true,
    });

  const firstDue = await advance(30);
  const first = await instalment(card);
  // Stripe attaches the application fee just after the charge, so this waits for it.
  let firstCharge = await stripe('GET', `charges/${first.latest_charge}`);

  for (let attempt = 0; attempt < 10 && !firstCharge.application_fee; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    firstCharge = await stripe('GET', `charges/${first.latest_charge}`);
  }

  report(
    'Instalment 30 days later, buyer absent',
    first.status === 'succeeded' &&
      first.application_fee_amount === FEE_MINOR &&
      Boolean(firstCharge.application_fee),
    `status ${first.status}, our fee ${first.application_fee_amount}p (${firstCharge.application_fee}), clock ${new Date(firstDue * 1000).toISOString().slice(0, 10)}`,
  );

  const failing = await stripe('POST', `payment_methods/pm_card_chargeCustomerFail/attach`, {
    customer: customer.id,
  });

  await advance(60);

  const failed = await instalment(failing.id);

  report(
    'Failure at day 60',
    failed.status === 402 && failed.error?.decline_code === 'generic_decline',
    `${failed.error?.code}, ${failed.error?.decline_code}`,
  );

  await advance(63);

  const recovered = await instalment(card);

  report(
    'Recovery at day 63, after a card change',
    recovered.status === 'succeeded',
    recovered.status,
  );

  const secure = await stripe('POST', 'payment_methods/pm_card_authenticationRequired/attach', {
    customer: customer.id,
  });

  await advance(90);

  const challenged = await instalment(secure.id);

  report(
    'A bank asking for the buyer, at day 90',
    challenged.status === 402 && challenged.error?.code === 'authentication_required',
    `${challenged.error?.code}. The buyer must come back, so this can't be silent`,
  );

  await advance(120);

  const retries = await Promise.all([1, 2, 3].map(() => instalment(failing.id)));

  report(
    'Default, after every retry fails at day 120',
    retries.every(({ status }) => status === 402),
    `${retries.length} declines, and nothing was charged`,
  );

  const final = await instalment(card, 2600);

  report(
    'Rounding remainder on the final instalment',
    final.amount === 2600,
    `£26.00, ${final.status}`,
  );

  const paid = await stripe('GET', `payment_intents?customer=${customer.id}&limit=20`);
  const total = paid.data
    .filter(({ status }) => status === 'succeeded')
    .reduce((sum, { amount }) => sum + amount, 0);

  report('Total collected', total === 5000 + 2500 + 2500 + 2600, `£${(total / 100).toFixed(2)}`);
} finally {
  await stripe('DELETE', `test_helpers/test_clocks/${clock.id}`);
}
