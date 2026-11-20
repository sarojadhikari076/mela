'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { Button, Heading, Paragraph } from '@heroui/react';
import { attempt, giftsControllerErase } from '@mela/api-client';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { familyHeaders } from '../family/family-session';

export type EraseLedgerProps = {
  bookingId: string;
  token: string;
  onDownload: () => void;
  onErased: () => void;
};

/**
 * The family's right to erase its own book (decisions 801 and 957): the host's alone, asked once,
 * with the download offered first, since it can't be undone.
 */
export function EraseLedger({ bookingId, token, onDownload, onErased }: EraseLedgerProps) {
  const t = useTranslations('gifts.erase');
  const problemText = useProblemText();
  const [isAsking, setAsking] = useState(false);
  const [isPending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function erase() {
    setPending(true);

    const result = await attempt(() =>
      giftsControllerErase({
        client: browserApi,
        path: { bookingId },
        headers: familyHeaders(token),
      }),
    );

    setPending(false);

    if (result.ok) {
      setAsking(false);
      onErased();
    } else {
      setProblem(problemText(result));
    }
  }

  return (
    <section
      aria-labelledby="ledger-erase"
      className="flex flex-col gap-3 rounded-2xl border border-separator p-4"
    >
      <Heading className="text-lg font-semibold" id="ledger-erase" level={2}>
        {t('title')}
      </Heading>
      <Paragraph className="text-muted" size="sm">
        {t('description')}
      </Paragraph>
      {isAsking ? (
        <div className="flex flex-col gap-3 rounded-xl bg-danger-soft p-3">
          <Paragraph size="sm">{t('ask')}</Paragraph>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onPress={onDownload}>
              <ArrowDownToLine aria-hidden />
              {t('downloadFirst')}
            </Button>
            <Button isPending={isPending} size="sm" variant="danger" onPress={() => void erase()}>
              {t('yes')}
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              onPress={() => {
                setAsking(false);
              }}
            >
              {t('keep')}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          className="self-start"
          size="sm"
          variant="danger-soft"
          onPress={() => {
            setAsking(true);
          }}
        >
          {t('start')}
        </Button>
      )}
      {problem && <Problem message={problem} />}
    </section>
  );
}
