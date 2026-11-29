'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Paragraph, Skeleton } from '@heroui/react';
import { attempt } from '@mela/api-client';
import {
  MAX_HOUSEHOLDS,
  familyGuestsSchema,
  type FamilyGuests,
  type HouseholdView,
} from '@mela/contracts';
import { Announce, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Panel } from '../ui/panel';
import { useProblem } from '../use-problem';
import { useRead, type Read } from '../use-read';

import { AddHousehold } from './add-household';
import { FamilyHeadcount } from './family-headcount';
import { GuestContacts } from './guest-contacts';
import type { GuestsCalls } from './guests-calls';
import { HouseholdRow } from './household-row';

/** The guest list, read on its function's route, and read again after every change to it. */
export function useGuests(occasionId: string, calls: GuestsCalls): Read<FamilyGuests> {
  return useRead(`guests:${occasionId}`, calls.read, (data) => familyGuestsSchema.parse(data));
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

type AddingProps = {
  occasionId: string;
  households: readonly HouseholdView[];
  canAdd: boolean;
  onAdd: () => void;
  onDone: (said: string) => void;
};

/** The ways onto the list: from the account's contacts, or one household by hand. */
function Adding({ occasionId, households, canAdd, onAdd, onDone }: AddingProps) {
  const t = useTranslations('family.guests');

  return (
    <div className="flex flex-wrap gap-2">
      <GuestContacts households={households} occasionId={occasionId} onDone={onDone} />
      {canAdd && (
        <Button size="sm" variant="secondary" onPress={onAdd}>
          <Plus aria-hidden />
          {t('add')}
        </Button>
      )}
    </div>
  );
}

export type GuestListProps = {
  occasionId: string;
  calls: GuestsCalls;
  guests: Read<FamilyGuests>;
  /** The message a household's link is sent in, from WhatsApp or Viber. */
  shareText: (link: string) => string;
};

type HouseholdsProps = {
  households: readonly HouseholdView[];
  canText: boolean;
  /** Adding the first household, whose form stands in for saying there are none. */
  isAdding: boolean;
  actions: ReturnType<typeof useGuestActions>;
  shareText: GuestListProps['shareText'];
};

/** The households invited, each with its answer, its link to send and a way to take it back. */
function Households({ households, canText, isAdding, actions, shareText }: HouseholdsProps) {
  const t = useTranslations('family.guests');

  if (households.length === 0) {
    return isAdding ? null : (
      <Paragraph className="text-muted" size="sm">
        {t('none')}
      </Paragraph>
    );
  }

  return (
    <ul aria-label={t('title')} className="flex flex-col divide-y divide-separator">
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
  );
}

/**
 * A function's guests (P2b, decision 1121), for the host and a member with GUESTS: the headcount,
 * inviting from contacts or by hand, each household with its answer and how it was sent, and a
 * way to send each its link from the family's phone. The venue never sees this list, only the
 * counts (rule 4).
 */
export function GuestList({ occasionId, calls, guests: read, shareText }: GuestListProps) {
  const t = useTranslations('family.guests');
  const [isAdding, setAdding] = useState(false);
  const actions = useGuestActions(calls, read.reload);
  const guests = read.data;
  const households = guests?.households ?? [];
  const canText = guests?.canText === true;

  return (
    <Panel description={t('description')} title={t('title')}>
      {guests ? <FamilyHeadcount headcount={guests.headcount} /> : <Skeleton className="h-16" />}
      {read.loaded.state === 'failed' && <Problem message={read.loaded.problem} />}
      {guests && (
        <Adding
          canAdd={!isAdding && households.length < MAX_HOUSEHOLDS}
          households={households}
          occasionId={occasionId}
          onAdd={() => {
            setAdding(true);
          }}
          onDone={(said) => {
            actions.say(said);
            read.reload();
          }}
        />
      )}
      {isAdding && (
        <AddHousehold
          add={calls.add}
          onAdded={(name) => {
            setAdding(false);
            actions.say(t('added', { name }));
            read.reload();
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      )}
      <Said problem={actions.problem} said={actions.said} />
      {guests && (
        <Households
          actions={actions}
          canText={canText}
          households={households}
          isAdding={isAdding}
          shareText={shareText}
        />
      )}
    </Panel>
  );
}
