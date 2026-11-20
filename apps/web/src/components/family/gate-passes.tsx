'use client';

import { Ticket } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import { attempt, familyGuestsControllerIssuePasses } from '@mela/api-client';
import type { FamilyBooking, FamilyGuests } from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

import { familyHeaders } from './family-session';

export type GatePassesProps = {
  booking: FamilyBooking;
  guests: FamilyGuests;
  token: string;
  onIssued: () => void;
};

/**
 * Passes for the gate (doc 22, P2c; decision 931). A household that says some are coming to a
 * confirmed booking gets its pass straight away; those that answered while the booking was only
 * held are waiting, and this makes theirs with one press. Shown only while some are waiting.
 */
export function GatePasses({ booking, guests, token, onIssued }: GatePassesProps) {
  const t = useTranslations('family.guests');
  const problemText = useProblemText();
  const [isPending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const waiting = guests.households.filter(
    ({ rsvp, hasPass }) => rsvp !== null && rsvp.count > 0 && !hasPass,
  ).length;

  if (booking.status !== 'CONFIRMED' || waiting === 0) {
    return null;
  }

  async function issue() {
    setPending(true);
    setProblem(null);

    const result = await attempt(() =>
      familyGuestsControllerIssuePasses({
        client: browserApi,
        path: { bookingId: booking.id },
        headers: familyHeaders(token),
      }),
    );

    setPending(false);

    if (result.ok) {
      onIssued();
    } else {
      setProblem(problemText(result));
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-default p-3">
      <Heading className="text-base font-semibold" level={3}>
        {t('passesTitle')}
      </Heading>
      <Paragraph size="sm">{t('passesNeeded', { count: waiting })}</Paragraph>
      <Paragraph className="text-muted" size="xs">
        {t('passesHint')}
      </Paragraph>
      {problem && <Problem message={problem} />}
      <Button className="self-start" isPending={isPending} size="sm" onPress={() => void issue()}>
        <Ticket aria-hidden />
        {t('issuePasses')}
      </Button>
    </div>
  );
}
