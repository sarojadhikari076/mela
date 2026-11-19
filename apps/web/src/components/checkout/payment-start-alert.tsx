'use client';

import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  AlertTitle,
  Button,
} from '@heroui/react';
import { languageOf } from '@mela/contracts';
import { formatTimeIn } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

/** Why the last attempt to start a payment failed, and how many have failed in a row. */
export type PaymentStartFailure = {
  message: string;
  /**
   * True when nothing was refused: no reply, or the server failing. Pressing again can then work,
   * where a refusal such as sold-out tickets would only be refused again.
   */
  canRetry: boolean;
  /** Consecutive failures since the last start that worked. */
  count: number;
};

export type PaymentStartAlertProps = {
  failure: PaymentStartFailure;
  /** When the hold ends, which the second failure in a row says (decision 862). */
  heldUntil: string;
  onRetry: () => Promise<unknown>;
};

/**
 * A payment that couldn't start, said beside the button that started it (decision 862). The first
 * failure says nobody was charged and offers another go; the second also says how long the
 * tickets stay held, on the buyer's own clock, because that is when they would start wondering.
 */
export function PaymentStartAlert({ failure, heldUntil, onRetry }: PaymentStartAlertProps) {
  const t = useTranslations('checkout.start');
  const language = languageOf(useLocale());
  const [isRetrying, setIsRetrying] = useState(false);
  const time = formatTimeIn(heldUntil, {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language,
  });

  return (
    <AlertRoot role="alert" status="danger">
      <AlertIndicator />
      <AlertContent>
        <AlertTitle>{failure.message}</AlertTitle>
        {failure.count > 1 && <AlertDescription>{t('heldUntil', { time })}</AlertDescription>}
        {/* Under the words rather than beside them, so a phone doesn't squeeze them to a column. */}
        {failure.canRetry && (
          <Button
            className="mt-2 self-start"
            isPending={isRetrying}
            size="sm"
            variant="secondary"
            onPress={() => {
              setIsRetrying(true);
              void onRetry().finally(() => {
                setIsRetrying(false);
              });
            }}
          >
            {t('retry')}
          </Button>
        )}
      </AlertContent>
    </AlertRoot>
  );
}
