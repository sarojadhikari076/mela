'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Skeleton } from '@heroui/react';
import { attempt } from '@mela/api-client';
import {
  MAX_HOUSEHOLDS,
  familyGuestsSchema,
  type FamilyGuests as Guests,
  type HouseholdView,
} from '@mela/contracts';
import { Announce, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import { useProblem } from '../../lib/browser/use-problem';

import { AddHousehold } from './add-household';
import { FamilyHeadcount } from './family-headcount';
import { FUNCTION_CARD } from './function-card-class';
import { GuestContacts } from './guest-contacts';
import type { GuestsCalls } from './guests-calls';
import { HouseholdRow } from './household-row';

const SECTION = FUNCTION_CARD;

/** The guest list, read on its own route, and reread after every change to it. */
function useGuests(calls: GuestsCalls) {
  const [guests, setGuests] = useState<Guests | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    void attempt(calls.read).then((result) => {
      if (isCurrent && result.ok) {
        setGuests(familyGuestsSchema.parse(result.data));
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [calls, tries]);

  const reload = useCallback(() => {
    setTries((count) => count + 1);
  }, []);

  return { guests, reload };
}

/** Each change to a household, said under the list when done, or what went wrong. */
function useGuestActions(calls: GuestsCalls, onDone: () => void) {
  const t = useTranslations('family.guests');
  const problemText = useProblem();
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

  return {
    busy,
    said,
    problem,
    say: setSaid,
    remove: (household: HouseholdView) =>
      act(household, calls.remove(household.id), t('removed', { name: household.name })),
    text: (household: HouseholdView) =>
      act(household, calls.text(household.id), t('textedNow', { name: household.name })),
  };
}

type GuestsHeadingProps = { canAdd: boolean; onAdd: () => void };

function GuestsHeading({ canAdd, onAdd }: GuestsHeadingProps) {
  const t = useTranslations('family.guests');

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <Heading className="text-lg font-semibold" id="family-guests" level={2}>
          {t('title')}
        </Heading>
        {canAdd && (
          <Button className="shrink-0" size="sm" variant="secondary" onPress={onAdd}>
            <Plus aria-hidden />
            {t('add')}
          </Button>
        )}
      </div>
      <Paragraph className="text-muted" size="sm">
        {t('description')}
      </Paragraph>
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

type ContactsBarProps = {
  occasionId: string | undefined;
  /** Null while the list loads. */
  guests: Guests | null;
  onDone: (said: string) => void;
};

/** Inviting from contacts, on a function's own list once it has loaded (decision 1126). */
function ContactsBar({ occasionId, guests, onDone }: ContactsBarProps) {
  return occasionId && guests ? (
    <GuestContacts households={guests.households} occasionId={occasionId} onDone={onDone} />
  ) : null;
}

export type GuestListProps = {
  calls: GuestsCalls;
  /** The card it sits in, as the page around it draws its other cards. */
  className?: string;
  /** The message a household's link is sent in, from WhatsApp or Viber. */
  shareText: (link: string) => string;
  onChanged?: () => void;
  /** The function, for inviting from the caller's own contacts (decision 1126). */
  occasionId?: string;
};

/**
 * A function's guests (P2b, decision 1121), for the host and a member with GUESTS: the headcount,
 * each household and its answer, a way to send each its link, and a form to invite another. The
 * venue never sees this list, only the counts (rule 4).
 */
export function GuestList({
  calls,
  className = SECTION,
  shareText,
  onChanged,
  occasionId,
}: GuestListProps) {
  const t = useTranslations('family.guests');
  const { guests, reload } = useGuests(calls);
  const [isAdding, setAdding] = useState(false);
  const changed = () => {
    reload();
    onChanged?.();
  };
  const actions = useGuestActions(calls, changed);
  const canText = guests?.canText === true;
  const households = guests?.households ?? [];

  return (
    <section aria-labelledby="family-guests" className={className}>
      <GuestsHeading
        canAdd={!isAdding && households.length < MAX_HOUSEHOLDS}
        onAdd={() => {
          setAdding(true);
        }}
      />
      <ContactsBar
        guests={guests}
        occasionId={occasionId}
        onDone={(said) => {
          actions.say(said);
          changed();
        }}
      />
      {guests ? <FamilyHeadcount headcount={guests.headcount} /> : <Skeleton className="h-16" />}
      {isAdding && (
        <AddHousehold
          add={calls.add}
          asksPhone={canText}
          onAdded={(name) => {
            setAdding(false);
            actions.say(t('added', { name }));
            changed();
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      )}
      <Said problem={actions.problem} said={actions.said} />
      {guests && households.length === 0 && !isAdding && (
        <Paragraph className="text-muted" size="sm">
          {t('none')}
        </Paragraph>
      )}
      {households.length > 0 && (
        <ul className="flex flex-col divide-y divide-separator">
          {households.map((household) => (
            <HouseholdRow
              key={household.id}
              canText={canText}
              household={household}
              isBusy={actions.busy === household.id}
              shareText={shareText(household.link)}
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
