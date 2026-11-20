'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Skeleton } from '@heroui/react';
import {
  attempt,
  familyGuestsControllerGuests,
  familyGuestsControllerRemove,
  familyGuestsControllerText,
} from '@mela/api-client';
import {
  MAX_HOUSEHOLDS,
  familyGuestsSchema,
  type FamilyBooking,
  type FamilyGuests as Guests,
  type HouseholdView,
} from '@mela/contracts';
import { Announce, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';

import { AddHousehold } from './add-household';
import { FamilyHeadcount } from './family-headcount';
import { familyHeaders } from './family-session';
import { GatePasses } from './gate-passes';
import { HouseholdRow } from './household-row';

const SECTION = 'flex flex-col gap-3 rounded-2xl border border-separator p-4';

/** The guest list, read on its own route, and reread after every change to it. */
function useGuests(bookingId: string, token: string) {
  const [guests, setGuests] = useState<Guests | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    void attempt(() =>
      familyGuestsControllerGuests({
        client: browserApi,
        path: { bookingId },
        headers: familyHeaders(token),
      }),
    ).then((result) => {
      if (isCurrent && result.ok) {
        setGuests(familyGuestsSchema.parse(result.data));
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [bookingId, token, tries]);

  const reload = useCallback(() => {
    setTries((count) => count + 1);
  }, []);

  return { guests, reload };
}

/** Each change to a household, said under the list when done, or what went wrong. */
function useGuestActions(bookingId: string, token: string, onDone: () => void) {
  const t = useTranslations('family.guests');
  const problemText = useProblemText();
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  async function act(household: HouseholdView, call: Parameters<typeof attempt>[0], done: string) {
    setBusy(household.id);
    setProblem(null);

    const result = await attempt(call);

    setBusy(null);

    if (result.ok) {
      setSaid(done);
      onDone();
    } else {
      setProblem(problemText(result));
    }
  }

  const path = (household: HouseholdView) => ({ bookingId, householdId: household.id });
  const headers = familyHeaders(token);

  return {
    busy,
    said,
    problem,
    say: setSaid,
    remove: (household: HouseholdView) =>
      act(
        household,
        () => familyGuestsControllerRemove({ client: browserApi, path: path(household), headers }),
        t('removed', { name: household.name }),
      ),
    text: (household: HouseholdView) =>
      act(
        household,
        () => familyGuestsControllerText({ client: browserApi, path: path(household), headers }),
        t('textedNow', { name: household.name }),
      ),
  };
}

type GuestsHeadingProps = { canAdd: boolean; onAdd: () => void };

function GuestsHeading({ canAdd, onAdd }: GuestsHeadingProps) {
  const t = useTranslations('family.guests');

  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex min-w-0 flex-col gap-1">
        <Heading className="text-lg font-semibold" id="family-guests" level={2}>
          {t('title')}
        </Heading>
        <Paragraph className="text-muted" size="sm">
          {t('description')}
        </Paragraph>
      </div>
      {canAdd && (
        <Button className="shrink-0" size="sm" variant="secondary" onPress={onAdd}>
          <Plus aria-hidden />
          {t('add')}
        </Button>
      )}
    </div>
  );
}

type SaidProps = { said: string; problem: string | null };

/** What the last change did, on the page and out loud, or what went wrong. */
function Said({ said, problem }: SaidProps) {
  return (
    <>
      {problem && <Problem message={problem} />}
      <Announce message={said} />
      {said && (
        <Paragraph role="status" size="sm">
          {said}
        </Paragraph>
      )}
    </>
  );
}

export type FamilyGuestsProps = { booking: FamilyBooking; token: string; onChanged: () => void };

/**
 * The family's guests (P2b), for the host and a delegate with GUESTS: the headcount, each
 * household and its answer, a way to send each its link, and a form to invite another. The venue
 * never sees this list, only the counts (rule 4).
 */
export function FamilyGuests({ booking, token, onChanged }: FamilyGuestsProps) {
  const t = useTranslations('family.guests');
  const { guests, reload } = useGuests(booking.id, token);
  const [isAdding, setAdding] = useState(false);
  const actions = useGuestActions(booking.id, token, () => {
    reload();
    onChanged();
  });

  return (
    <section aria-labelledby="family-guests" className={SECTION}>
      <GuestsHeading
        canAdd={!isAdding && (guests?.households.length ?? 0) < MAX_HOUSEHOLDS}
        onAdd={() => {
          setAdding(true);
        }}
      />
      {guests ? <FamilyHeadcount headcount={guests.headcount} /> : <Skeleton className="h-16" />}
      {guests && (
        <GatePasses
          booking={booking}
          guests={guests}
          token={token}
          onIssued={() => {
            actions.say(t('passesIssued'));
            reload();
          }}
        />
      )}
      {isAdding && (
        <AddHousehold
          bookingId={booking.id}
          token={token}
          onAdded={(name) => {
            setAdding(false);
            actions.say(t('added', { name }));
            reload();
            onChanged();
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      )}
      <Said problem={actions.problem} said={actions.said} />
      {guests?.households.length === 0 && !isAdding && (
        <Paragraph className="text-muted" size="sm">
          {t('none')}
        </Paragraph>
      )}
      {guests && guests.households.length > 0 && (
        <ul className="flex flex-col divide-y divide-separator">
          {guests.households.map((household) => (
            <HouseholdRow
              key={household.id}
              booking={booking}
              household={household}
              isBusy={actions.busy === household.id}
              onCopied={() => {
                actions.say(t('copied'));
              }}
              onRemove={() => void actions.remove(household)}
              onText={() => void actions.text(household)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
