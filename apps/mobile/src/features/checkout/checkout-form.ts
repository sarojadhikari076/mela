import {
  asStored,
  contactProblemOf,
  countryFor,
  phoneCountryFor,
  ticketPlaces,
} from '@mela/buyer-core';
import {
  checkoutDetailsSchema,
  type CheckoutDetails,
  type CheckoutView,
  type SmsCountry,
} from '@mela/contracts';

export type Attendee = { name: string; email: string; sendTicket: boolean };

/** The checkout's form as the screen holds it; `toDetails` makes it what the API takes. */
export type CheckoutForm = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  phoneCountry: SmsCountry;
  /** The buyer asked for their tickets by SMS too (decision 453). */
  wantsSms: boolean;
  smsCode: string;
  hasAddress: boolean;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postcode: string;
  country: CheckoutDetails['country'];
  ageConfirmed: boolean;
  /** Each whole-order question's answer, by its id. */
  answers: Record<string, { choiceIds: string[]; text: string }>;
  /** One per admission ticket, in `ticketPlaces` order. */
  attendees: Attendee[];
};

/** Who's signed in, whose name and address a new checkout starts with. */
export type Buyer = { name: string; email: string } | null;

/** "Grace Hopper" as a first and a last name; one word is a first name alone. */
function namesOf(name: string): { first: string; last: string } {
  const [first = '', ...rest] = name.trim().split(/\s+/);

  return { first, last: rest.join(' ') };
}

/**
 * Where the form starts: what the checkout already holds, else the signed-in buyer's own name and
 * address, so an account's tickets land on it without a word typed (decision 1039).
 */
/** How a screen names one ticket of several of a kind, such as "Weekend Pass, ticket 2". */
export type PlaceLabel = (name: string, number: number) => string;

export function formFor(checkout: CheckoutView, buyer: Buyer, labelOf: PlaceLabel): CheckoutForm {
  const names = namesOf(buyer?.name ?? '');
  const places = ticketPlaces(checkout, labelOf);

  return {
    firstName: checkout.firstName || names.first,
    lastName: checkout.lastName || names.last,
    email: checkout.email || (buyer?.email ?? ''),
    phone: checkout.phone,
    phoneCountry: phoneCountryFor(checkout),
    wantsSms: checkout.sms !== null && checkout.phoneChannel === 'SMS',
    smsCode: '',
    hasAddress: checkout.addressLine1 !== '',
    addressLine1: checkout.addressLine1,
    addressLine2: checkout.addressLine2,
    city: checkout.city,
    postcode: checkout.postcode,
    country: countryFor(checkout),
    ageConfirmed: checkout.ageConfirmed,
    answers: Object.fromEntries(
      checkout.questions.map(({ id, choiceIds, text }) => [id, { choiceIds, text }]),
    ),
    attendees: places.map(({ attendee }) => ({
      name: attendee.name,
      email: attendee.email,
      sendTicket: attendee.sendTicket,
    })),
  };
}

/** The form as the API takes it: an address whole or not at all, and only the named tickets. */
export function toDetails(
  form: CheckoutForm,
  checkout: CheckoutView,
  labelOf: PlaceLabel,
): CheckoutDetails {
  const places = ticketPlaces(checkout, labelOf);
  const address = form.hasAddress
    ? {
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim(),
        city: form.city.trim(),
        postcode: form.postcode.trim().toUpperCase(),
      }
    : { addressLine1: '', addressLine2: '', city: '', postcode: '' };

  return {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    phoneCountry: form.phoneCountry,
    phoneChannel: checkout.sms !== null && form.wantsSms ? 'SMS' : null,
    ...address,
    country: form.country,
    ageConfirmed: form.ageConfirmed,
    answers: checkout.questions.map(({ id }) => ({
      optionGroupId: id,
      choiceIds: form.answers[id]?.choiceIds ?? [],
      text: (form.answers[id]?.text ?? '').trim(),
    })),
    attendees: places
      .map(({ attendee }, index) => ({
        ...attendee,
        name: (form.attendees[index]?.name ?? '').trim(),
        email: (form.attendees[index]?.email ?? '').trim(),
        sendTicket: form.attendees[index]?.sendTicket ?? false,
      }))
      .filter(({ name, email }) => name !== '' || email !== ''),
  };
}

/** A field the form flags, and the words for why, by their key under `checkout.errors`. */
export type FieldError = {
  field: `attendees.${number}.email` | `answers.${string}` | keyof CheckoutForm;
  key:
    | 'firstName'
    | 'lastName'
    | 'email'
    | 'phone'
    | 'address'
    | 'city'
    | 'postcode'
    | 'attendeeEmail'
    | 'age'
    | 'answer'
    | 'smsFirst';
};

/** The contracts' fields a buyer types, each the form's field of the same name. */
const ISSUE_FIELDS: Partial<Record<string, Pick<FieldError, 'field' | 'key'>>> = {
  firstName: { field: 'firstName', key: 'firstName' },
  lastName: { field: 'lastName', key: 'lastName' },
  email: { field: 'email', key: 'email' },
  phone: { field: 'phone', key: 'phone' },
  addressLine1: { field: 'addressLine1', key: 'address' },
  city: { field: 'city', key: 'city' },
  postcode: { field: 'postcode', key: 'postcode' },
};

/** What the contracts' own rules refuse, each against the field the buyer typed it in. */
function schemaProblems(details: CheckoutDetails): FieldError[] {
  const parsed = checkoutDetailsSchema.safeParse(details);
  const problems: FieldError[] = [];

  for (const { path } of parsed.success ? [] : parsed.error.issues) {
    const [first, index, second] = path;
    const known = typeof first === 'string' ? ISSUE_FIELDS[first] : undefined;

    if (first === 'attendees' && typeof index === 'number' && second === 'email') {
      problems.push({ field: `attendees.${index}.email`, key: 'attendeeEmail' });
    } else if (known !== undefined && !problems.some(({ field }) => field === known.field)) {
      problems.push(known);
    }
  }

  return problems;
}

/** An email, unless the tickets go by SMS to a number proved here (decision 453). */
function contactProblem(details: CheckoutDetails, checkout: CheckoutView): FieldError | null {
  const contact = contactProblemOf(details, checkout.isPhoneVerified ? checkout.phone : null);

  if (contact === null) {
    return null;
  }

  return contact.field === 'email'
    ? { field: 'email', key: 'email' }
    : { field: 'wantsSms', key: 'smsFirst' };
}

/** Each required question left without an answer. */
function questionProblems(details: CheckoutDetails, checkout: CheckoutView): FieldError[] {
  return checkout.questions
    .filter(({ id, isRequired }) => {
      const answer = details.answers.find(({ optionGroupId }) => optionGroupId === id);

      return (
        isRequired &&
        (answer === undefined || (answer.choiceIds.length === 0 && answer.text === ''))
      );
    })
    .map(({ id }) => ({ field: `answers.${id}`, key: 'answer' }));
}

/**
 * Everything the API would refuse, said against its own field before anything is sent: the
 * contracts' own rules, then the contact, the age limit, and each required question.
 */
export function problemsOf(details: CheckoutDetails, checkout: CheckoutView): FieldError[] {
  const problems = schemaProblems(details);
  const contact = contactProblem(details, checkout);

  if (contact !== null && !problems.some(({ field }) => field === contact.field)) {
    problems.push(contact);
  }

  if (checkout.minimumAge !== null && !details.ageConfirmed) {
    problems.push({ field: 'ageConfirmed', key: 'age' });
  }

  return [...problems, ...questionProblems(details, checkout)];
}

/** Whether the number in the field is the one the buyer proved, as the API stores it. */
export function isProvedNumber(
  form: Pick<CheckoutForm, 'phone' | 'phoneCountry'>,
  checkout: CheckoutView,
): boolean {
  return (
    checkout.isPhoneVerified &&
    form.phone.trim() !== '' &&
    asStored(form.phone, form.phoneCountry) === checkout.phone
  );
}
