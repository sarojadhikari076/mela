'use client';

import { CircleExclamation } from '@gravity-ui/icons';
import { Button, Card, Paragraph, Skeleton } from '@heroui/react';
import { attempt, receiptsControllerRead } from '@mela/api-client';
import { languageOf, publicReceiptSchema, type PublicReceipt } from '@mela/contracts';
import { EmptyState, PageTitle } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { browserApi } from '../lib/browser-api';

type Loaded =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'unreachable' }
  | { state: 'ready'; receipt: PublicReceipt };

/**
 * A receipt in the family's language, as the venue issued it (decision 723): the number, both
 * calendars, the amount in figures and words, and a void across the top if it was voided.
 */
export function ReceiptView() {
  const t = useTranslations('receipt');
  const language = languageOf(useLocale());
  const { receiptId } = useParams<{ receiptId: string }>();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const token = window.location.hash.slice(1);

    void attempt(() =>
      receiptsControllerRead({
        client: browserApi,
        path: { receiptId },
        query: { language },
        headers: { 'x-receipt-token': token },
      }),
    ).then((result) => {
      if (result.ok && result.data) {
        setLoaded({ state: 'ready', receipt: publicReceiptSchema.parse(result.data) });
        return;
      }

      // Only the server refusing means the link is wrong; no reply says nothing about it.
      const isRefused = result.ok || (result.status !== null && result.status < 500);

      setLoaded({ state: isRefused ? 'missing' : 'unreachable' });
    });
  }, [receiptId, language, tries]);

  if (loaded.state === 'loading') {
    return <Skeleton className="h-96 w-full rounded-2xl" />;
  }

  if (loaded.state !== 'ready') {
    return (
      <EmptyState
        action={
          loaded.state === 'unreachable' && (
            <Button
              variant="secondary"
              onPress={() => {
                setLoaded({ state: 'loading' });
                setTries((count) => count + 1);
              }}
            >
              {t('retry')}
            </Button>
          )
        }
        headingLevel="h1"
        icon={CircleExclamation}
        title={t('title')}
      >
        {t(loaded.state === 'missing' ? 'missing' : 'unreachable')}
      </EmptyState>
    );
  }

  return <ReceiptCard receipt={loaded.receipt} />;
}

type ReceiptCardProps = { receipt: PublicReceipt };

function ReceiptCard({ receipt }: ReceiptCardProps) {
  return (
    <Card className="flex flex-col gap-5 p-5">
      {receipt.voided && (
        <Paragraph className="rounded-lg bg-danger/10 px-3 py-2 font-semibold text-danger">
          {receipt.voided}
        </Paragraph>
      )}
      <header className="flex flex-col gap-1">
        <Paragraph className="text-muted" size="sm">
          {receipt.venueName}
        </Paragraph>
        <PageTitle density="public">
          {receipt.title} {receipt.number}
        </PageTitle>
        <Paragraph size="sm">{receipt.issuedBs}</Paragraph>
        <Paragraph className="text-muted" size="sm">
          {receipt.issuedAd}
        </Paragraph>
      </header>
      <div className="flex flex-col gap-1">
        <span className="text-3xl font-semibold tabular-nums">{receipt.amount}</span>
        <Paragraph size="sm">{receipt.amountInWords}</Paragraph>
      </div>
      <dl className="flex flex-col divide-y divide-separator">
        {receipt.rows.map(({ label, value }) => (
          <div key={label} className="flex justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <Paragraph className="text-muted" size="sm">
        {receipt.notice}
      </Paragraph>
    </Card>
  );
}
