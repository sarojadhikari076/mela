import { smsSegments, type BookingStatus, type Headcount } from '@mela/contracts';
import { addDays } from '@mela/i18n';

/**
 * The last day a household's answer may change, which is when the venue needs the final plate
 * count: the terms' `guaranteeDays` before the function, that day included, as decision 706 lets
 * the plates change. Null when the booking has no day or its terms don't say. The one place the
 * December visits may move it (doc 22, "What the visits may change").
 */
export function guaranteeDeadline(
  date: string | null,
  guaranteeDays: number | null,
): string | null {
  return date === null || guaranteeDays === null ? null : addDays(date, -guaranteeDays);
}

export type RsvpWindow = {
  status: BookingStatus;
  /** Today in the venue's clock (decision 693). */
  today: string;
  date: string | null;
  guaranteeBy: string | null;
};

/**
 * Whether households may still answer: while the booking stands held or confirmed, through the
 * guarantee deadline, or the function's own day when the terms set none.
 */
export function isRsvpOpen({ status, today, date, guaranteeBy }: RsvpWindow): boolean {
  const lastDay = guaranteeBy ?? date;

  return (status === 'HELD' || status === 'CONFIRMED') && (lastDay === null || today <= lastDay);
}

export type HouseholdAnswer = { invited: number; rsvpCount: number | null };

/**
 * The expected headcount (P2b): the sum of the answers, beside the households yet to answer and
 * the people they invite. Counts only, which is all the venue ever reads (rule 4).
 */
export function headcountOf(
  households: readonly HouseholdAnswer[],
  window: Pick<Headcount, 'guaranteeBy' | 'isOpen' | 'arrived'>,
): Headcount {
  const waiting = households.filter(({ rsvpCount }) => rsvpCount === null);
  const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

  return {
    households: households.length,
    invited: sum(households.map(({ invited }) => invited)),
    answered: households.length - waiting.length,
    coming: sum(households.map(({ rsvpCount }) => rsvpCount ?? 0)),
    awaiting: waiting.length,
    awaitingInvited: sum(waiting.map(({ invited }) => invited)),
    ...window,
  };
}

/** Nepali's ceiling on a text (decision 448): two SMS. */
const MAX_SEGMENTS = 2;
const ELLIPSIS = '…';

const inviteText = (family: string, link: string) =>
  `${family} को निम्तो। आउने संख्या यहाँ भन्नुहोस्: ${link}`;

/**
 * A household's invitation by SMS (P2b), in Nepali: whose it is and the link, which is never
 * cut. A family name too long for two texts is shortened instead, as a ticket's event name is.
 */
export type InviteSmsArgs = { family: string; link: string };

export function inviteSms({ family, link }: InviteSmsArgs): string {
  if (smsSegments(inviteText(family, link)) <= MAX_SEGMENTS) {
    return inviteText(family, link);
  }

  // Shortened with the ellipsis counted, so what is sent is what was measured.
  let name = family;

  while (name.length > 0 && smsSegments(inviteText(`${name}${ELLIPSIS}`, link)) > MAX_SEGMENTS) {
    name = name.slice(0, -1);
  }

  return inviteText(`${name.trimEnd()}${ELLIPSIS}`, link);
}
