'use client';

import { Pencil } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { attempt, occasionsControllerUpdate } from '@mela/api-client';
import { occasionCan, type Occasion, type OccasionStatus } from '@mela/contracts';
import { FormSheet, StatusChip, type StatusTone } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { PageHeader } from '../../shared/shell/page-header';

import { useFunction } from './function-context';
import { FunctionForm, type FunctionDetails } from './function-form';
import { useFunctionWords } from './function-words';
import { usePlaces } from './use-places';

/** Planning is the ordinary state, so it is quiet; red is kept for a cancelled one. */
const TONES: Readonly<Record<OccasionStatus, StatusTone>> = {
  PLANNING: 'neutral',
  DONE: 'live',
  CANCELLED: 'problem',
};

/**
 * Saves a function's details. A palace booking's day and place are the venue's (decision 1112),
 * and the budget is the money's (1113): neither is sent by a member who may not set it.
 */
function useDetailsSaver(occasion: Occasion, onSaved: () => void) {
  const sayProblem = useProblem();
  const seesMoney = occasionCan(occasion.access, 'MONEY');

  return async ({
    kind: _kind,
    date,
    setting,
    place,
    budgetMinor,
    ...rest
  }: FunctionDetails): Promise<string | null> => {
    const change = {
      ...rest,
      ...(!occasion.venueBooked && { date, setting, place }),
      ...(seesMoney && { budgetMinor }),
    };
    const result = await attempt(() =>
      occasionsControllerUpdate({
        client: browserApi,
        path: { occasionId: occasion.id },
        body: change,
      }),
    );

    if (!result.ok) {
      return sayProblem(result);
    }

    onSaved();

    return null;
  };
}

/**
 * "Bratabandha · 9 Mangsir 2083, Tue 24 Nov · Ward 4, Budhanilkantha · 300 guests · Host". The
 * kind only when a title names the function, which is otherwise the kind; the place only once the
 * family has said where, since an undecided one reads as the day's "not fixed yet" again.
 */
function useFacts(occasion: Occasion): string {
  const t = useTranslations('functions');
  const words = useFunctionWords();
  const book = usePlaces();
  const { date, guestEstimate, budgetMinor, title, setting, venueBooked } = occasion;

  return [
    title ? t(`kind.${occasion.kind}`) : null,
    date === null ? t('page.noDay') : `${words.bsDay(date)}, ${words.adDay(date)}`,
    venueBooked ? t('mine.palace') : setting === 'UNDECIDED' ? null : words.place(occasion, book),
    guestEstimate === null ? null : words.guests(guestEstimate),
    budgetMinor === null ? null : t('page.budget', { amount: words.budget(budgetMinor) }),
    t(`mine.part.${occasion.access.role}`),
  ]
    .filter((part) => part !== null)
    .join(' · ');
}

/**
 * The function's own header over every tab of its console (A3): its name and state, what it is,
 * when and where, and for a member who plans it, changing those.
 */
export function FunctionConsoleHeader() {
  const t = useTranslations('functions');
  const { occasion, reload } = useFunction();
  const words = useFunctionWords();
  const facts = useFacts(occasion);
  const [isEditing, setEditing] = useState(false);
  const canPlan = occasion.status === 'PLANNING' && occasionCan(occasion.access, 'PLAN');
  const save = useDetailsSaver(occasion, () => {
    setEditing(false);
    reload();
  });

  return (
    <>
      <PageHeader
        actions={
          canPlan && (
            <Button
              variant="secondary"
              onPress={() => {
                setEditing(true);
              }}
            >
              <Pencil aria-hidden />
              {t('page.edit')}
            </Button>
          )
        }
        description={facts}
        status={
          <StatusChip tone={TONES[occasion.status]}>{t(`status.${occasion.status}`)}</StatusChip>
        }
        title={words.name(occasion)}
      />
      {isEditing && (
        <FormSheet
          title={t('page.edit')}
          onClose={() => {
            setEditing(false);
          }}
        >
          <FunctionForm
            initial={occasion}
            isKindFixed
            isVenueBooked={occasion.venueBooked}
            seesMoney={occasionCan(occasion.access, 'MONEY')}
            submitLabel={t('form.save')}
            onSubmit={save}
          />
        </FormSheet>
      )}
    </>
  );
}
