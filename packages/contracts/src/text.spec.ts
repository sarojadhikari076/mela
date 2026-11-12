import { describe, expect, it } from 'vitest';

import { PASSWORD_MAX_LENGTH, signInSchema, signUpSchema } from './auth.js';
import { checkoutDetailsSchema } from './checkout.js';
import { eventDetailsSchema } from './event.js';
import { updateOrderBuyerSchema } from './orders.js';
import { vatNumberSchema } from './organization.js';
import { phoneSchema } from './phone.js';
import { EMAIL_MAX_LENGTH, emailInput, optionalEmailInput, singleLine } from './text.js';

const lineSeparator = String.fromCodePoint(0x2028);
const rightToLeftOverride = String.fromCodePoint(0x202e);
const zeroWidthJoiner = String.fromCodePoint(0x200d);

describe('emailInput', () => {
  it('trims and lower-cases what it accepts', () => {
    expect(emailInput().parse('  Saroj@Example.COM ')).toBe('saroj@example.com');
  });

  it('refuses an address longer than one can be', () => {
    const local = 'a'.repeat(EMAIL_MAX_LENGTH);

    expect(emailInput().safeParse(`${local}@example.com`).success).toBe(false);
    expect(emailInput().safeParse(`${'a'.repeat(64)}@example.com`).success).toBe(true);
  });

  it('refuses something that is not an address', () => {
    expect(emailInput().safeParse('not an email').success).toBe(false);
  });

  it('lets the optional one be blank, and nothing else be wrong', () => {
    expect(optionalEmailInput().parse('  ')).toBe('');
    expect(optionalEmailInput().safeParse('nope').success).toBe(false);
  });
});

describe('singleLine', () => {
  const name = singleLine(20);

  it('trims', () => {
    expect(name.parse('  Mary Jane ')).toBe('Mary Jane');
  });

  it.each([
    ['a line break', 'Mary\nJane'],
    ['a carriage return', 'Mary\rJane'],
    ['a tab', 'Mary\tJane'],
    ['a null', 'Mary\0Jane'],
    ['a Unicode line separator', `Mary${lineSeparator}Jane`],
    ['a bidirectional override', `Mary${rightToLeftOverride}Jane`],
  ])('refuses %s', (_label, value) => {
    expect(name.safeParse(value).success).toBe(false);
  });

  it('keeps the joiners that Nepali conjuncts and emoji are written with', () => {
    expect(name.safeParse(`क्${zeroWidthJoiner}ष`).success).toBe(true);
  });

  it('refuses text over the limit, in the words it was given', () => {
    const result = singleLine(5, 'Too long').safeParse('abcdef');

    expect(result.error?.issues[0]?.message).toBe('Too long');
  });

  it('can be made required', () => {
    expect(name.min(1, 'Enter a name').safeParse('   ').success).toBe(false);
  });
});

describe('where the inputs are bounded', () => {
  it('refuses a sign-in password longer than a password can be', () => {
    const email = 'a@example.com';

    expect(
      signInSchema.safeParse({ email, password: 'x'.repeat(PASSWORD_MAX_LENGTH) }).success,
    ).toBe(true);
    expect(
      signInSchema.safeParse({ email, password: 'x'.repeat(PASSWORD_MAX_LENGTH + 1) }).success,
    ).toBe(false);
  });

  it('refuses a sign-in email longer than an address can be', () => {
    const email = `${'a'.repeat(EMAIL_MAX_LENGTH)}@example.com`;

    expect(signInSchema.safeParse({ email, password: 'x' }).success).toBe(false);
  });

  it('refuses a line break in a name on sign-up', () => {
    const result = signUpSchema.safeParse({
      name: 'Mary\nBcc: someone@example.com',
      email: 'mary@example.com',
      password: 'a long enough password',
    });

    expect(result.success).toBe(false);
  });

  it('refuses a phone number or VAT number a megabyte long', () => {
    expect(phoneSchema.safeParse('7'.repeat(1_000_000)).success).toBe(false);
    expect(vatNumberSchema.safeParse('GB1'.repeat(100_000)).success).toBe(false);
  });

  it('refuses a timezone a megabyte long without handing it to Intl', () => {
    const draft = eventDetailsSchema.safeParse({ timezone: 'x'.repeat(1_000_000) });

    expect(draft.error?.issues.some(({ path }) => path[0] === 'timezone')).toBe(true);
  });

  it('refuses a line break in an address line when an order is edited', () => {
    const result = updateOrderBuyerSchema.safeParse({
      firstName: 'Mary Jane',
      lastName: 'Watson',
      email: '',
      phone: '',
      addressLine1: '1 High St\n2 Low St',
      addressLine2: '',
      city: 'Bristol',
      postcode: '',
      country: '',
    });

    expect(result.error?.issues.map(({ path }) => path[0])).toEqual(['addressLine1']);
  });

  it('refuses a line break in a buyer name at checkout', () => {
    const result = checkoutDetailsSchema.safeParse({ firstName: 'A\nB' });

    expect(result.error?.issues.some(({ path }) => path[0] === 'firstName')).toBe(true);
  });
});
