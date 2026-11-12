'use client';

import { FieldError, Input, Label, Paragraph, TextField } from '@heroui/react';
import { parseAmount, quoteTicket, type FeeMode, type FeeSchedule } from '@mela/pricing';
import { Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { gbp } from './gbp';

const MAX_PRICE_MINOR = 1_000_000;
const MAX_TICKETS = 1_000_000;

/** Two places, because 3.25% and 3% are different promises. */
const share = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 2 });

function readCount(text: string): number | null {
  const count = /^\d{1,7}$/.test(text.replaceAll(',', '').trim())
    ? Number(text.replaceAll(',', ''))
    : null;

  return count !== null && count >= 1 && count <= MAX_TICKETS ? count : null;
}

export type FeeCalculatorProps = {
  /** Mela's standard fee as staff have set it, which the page reads from the API. */
  schedule: FeeSchedule;
};

/**
 * The same `quoteTicket` the API charges with, on the same fee, so this can't promise a figure
 * checkout won't honour. Stripe's processing is Stripe's, and depends on the card, so it's named,
 * not guessed.
 */
export function FeeCalculator({ schedule }: FeeCalculatorProps) {
  const t = useTranslations('marketing.calculator');
  const [priceText, setPriceText] = useState('20.00');
  const [countText, setCountText] = useState('1,000');
  const [mode, setMode] = useState<FeeMode>('PASS_ON');

  const parsedPrice = parseAmount(priceText.replace(/^£/, ''));
  const price = parsedPrice !== null && parsedPrice <= MAX_PRICE_MINOR ? parsedPrice : null;
  const count = readCount(countText);
  const quote = price === null ? null : quoteTicket(price, mode, schedule);
  const fee = quote ? quote.buyerPaysMinor - quote.organiserReceivesMinor : 0;
  const modes = [
    { id: 'PASS_ON', label: t('passOn') },
    { id: 'ABSORB', label: t('absorb') },
  ] as const satisfies readonly { id: FeeMode; label: string }[];

  return (
    <div className="grid overflow-hidden rounded-xl border border-separator bg-surface text-surface-foreground lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <form
        aria-label={t('formLabel')}
        className="flex flex-col gap-5 border-b border-separator p-5 sm:p-8 lg:border-r lg:border-b-0"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <TextField
          fullWidth
          inputMode="decimal"
          isInvalid={price === null}
          validationBehavior="aria"
          value={priceText}
          onChange={setPriceText}
        >
          <Label>{t('price')}</Label>
          <Input autoComplete="off" />
          <FieldError>{t('priceError')}</FieldError>
        </TextField>
        <TextField
          fullWidth
          inputMode="numeric"
          isInvalid={count === null}
          validationBehavior="aria"
          value={countText}
          onChange={setCountText}
        >
          <Label>{t('tickets')}</Label>
          <Input autoComplete="off" />
          <FieldError>{t('ticketsError')}</FieldError>
        </TextField>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t('fee')}</span>
          <Segmented
            label={t('fee')}
            options={modes}
            size="md"
            value={mode}
            onChange={(id) => {
              setMode(id as FeeMode);
            }}
          />
          <Paragraph size="sm" className="text-muted">
            {t('feeNote')}
          </Paragraph>
        </div>
      </form>

      <output aria-live="polite" className="flex flex-col gap-6 p-5 sm:p-8">
        {quote && count !== null ? (
          <>
            <dl className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-muted">{t('buyersPay')}</dt>
                <dd className="text-3xl font-semibold tabular-nums">{gbp(quote.buyerPaysMinor)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-muted">{t('youReceive')}</dt>
                <dd className="text-3xl font-semibold tabular-nums">
                  {gbp(quote.organiserReceivesMinor)}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-muted">{t('ourFee')}</dt>
                <dd className="text-3xl font-semibold tabular-nums">{gbp(fee)}</dd>
              </div>
            </dl>
            <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 border-t border-separator pt-5 text-sm">
              <dt className="text-muted">{t('receiveOn', { count })}</dt>
              <dd className="text-right font-semibold tabular-nums">
                {gbp(quote.organiserReceivesMinor * count)}
              </dd>
              <dt className="text-muted">{t('feesOn', { count })}</dt>
              <dd className="text-right tabular-nums">{gbp(fee * count)}</dd>
              <dt className="text-muted">{t('share')}</dt>
              <dd className="text-right tabular-nums">
                {price === 0 ? t('free') : share.format(fee / (price ?? 1))}
              </dd>
            </dl>
            <Paragraph size="sm" className="text-pretty text-muted">
              {price === 0 ? t('freeNote') : t('stripeNote')}
            </Paragraph>
          </>
        ) : (
          <Paragraph className="text-muted">{t('empty')}</Paragraph>
        )}
      </output>
    </div>
  );
}
