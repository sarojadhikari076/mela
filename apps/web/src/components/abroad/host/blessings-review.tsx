'use client';

import { Button, Chip, Paragraph } from '@heroui/react';
import { attempt, familyAbroadControllerDecide } from '@mela/api-client';
import { abroadSettingsSchema, type AbroadSettings, type BlessingView } from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { useProblemText } from '../../../lib/use-problem-text';
import { familyHeaders } from '../../family/family-session';
import { useWrittenWhen } from '../use-written-when';

const STATUS_COLORS = { PENDING: 'warning', SHOWN: 'success', HIDDEN: 'default' } as const;

export type BlessingsReviewProps = {
  bookingId: string;
  token: string;
  blessings: readonly BlessingView[];
  onSaved: (settings: AbroadSettings) => void;
};

/**
 * Every blessing guests sent, waiting ones first (decision 961): the host shows each on the page
 * and the hall's screen, or hides it, and can change their mind.
 */
export function BlessingsReview({ bookingId, token, blessings, onSaved }: BlessingsReviewProps) {
  const t = useTranslations('abroad.host.blessings');
  const problemText = useProblemText();
  const when = useWrittenWhen();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function decide(blessing: BlessingView, status: 'SHOWN' | 'HIDDEN') {
    setBusy(blessing.id);

    const result = await attempt(() =>
      familyAbroadControllerDecide({
        client: browserApi,
        path: { bookingId, blessingId: blessing.id },
        headers: familyHeaders(token),
        body: { status },
      }),
    );

    setBusy(null);

    if (result.ok) {
      setProblem(null);
      onSaved(abroadSettingsSchema.parse(result.data));
    } else {
      setProblem(problemText(result));
    }
  }

  if (blessings.length === 0) {
    return (
      <Paragraph className="text-muted" size="sm">
        {t('none')}
      </Paragraph>
    );
  }

  return (
    <>
      {problem && <Problem message={problem} />}
      <ul className="flex flex-col divide-y divide-separator">
        {blessings.map((blessing) => (
          <li key={blessing.id} className="flex flex-col gap-2 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <Paragraph className="whitespace-pre-line break-words">
                  {blessing.message}
                </Paragraph>
                <Paragraph className="text-muted" size="sm">
                  {blessing.name} · {when(blessing.createdAt)}
                </Paragraph>
              </div>
              <Chip color={STATUS_COLORS[blessing.status]} size="sm" variant="soft">
                {t(`status.${blessing.status}`)}
              </Chip>
            </div>
            <div className="flex flex-wrap gap-2">
              {blessing.status !== 'SHOWN' && (
                <Button
                  aria-label={t('showFor', { name: blessing.name })}
                  isDisabled={busy === blessing.id}
                  size="sm"
                  onPress={() => void decide(blessing, 'SHOWN')}
                >
                  {t('show')}
                </Button>
              )}
              {blessing.status !== 'HIDDEN' && (
                <Button
                  aria-label={t('hideFor', { name: blessing.name })}
                  isDisabled={busy === blessing.id}
                  size="sm"
                  variant="tertiary"
                  onPress={() => void decide(blessing, 'HIDDEN')}
                >
                  {t('hide')}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
