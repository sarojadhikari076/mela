'use client';

import { Plus } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import { attempt, venueControllerCreateShift } from '@mela/api-client';
import { PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

const HOUR = 60;

/** The shifts most palaces let (doc 22): a morning, the whole day, and an evening. */
const PRESETS = [
  { key: 'morning', startMinute: 10 * HOUR, endMinute: 15 * HOUR },
  { key: 'wholeDay', startMinute: 10 * HOUR, endMinute: 22 * HOUR },
  { key: 'evening', startMinute: 17 * HOUR, endMinute: 22 * HOUR },
] as const;

export type ShiftPresetsProps = { organizationId: string };

/**
 * A new venue's shifts in one press (spec 2.7; decision 827): Morning 10:00–15:00, Whole day
 * 10:00–22:00 and Evening 17:00–22:00, named in the account's language and each changeable after.
 * Added one after another, so a refusal stops at the shift that failed and says why.
 */
export function ShiftPresets({ organizationId }: ShiftPresetsProps) {
  const t = useTranslations('venue.shift');
  const router = useRouter();
  const sayProblem = useProblem();
  const [isPending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function add() {
    setPending(true);
    setProblem(null);

    let failure: string | null = null;

    for (const { key, startMinute, endMinute } of PRESETS) {
      const result = await attempt(() =>
        venueControllerCreateShift({
          client: browserApi,
          path: { orgId: organizationId },
          body: { name: t(`preset.${key}`), startMinute, endMinute },
        }),
      );

      if (!result.ok) {
        failure = sayProblem(result);
        break;
      }
    }

    setPending(false);
    setProblem(failure);
    router.refresh();

    if (!failure) {
      toast.success(t('presetsAdded'));
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {problem && <Problem message={problem} />}
      <PendingButton icon={Plus} isPending={isPending} onPress={() => void add()}>
        {t('presets')}
      </PendingButton>
    </div>
  );
}
