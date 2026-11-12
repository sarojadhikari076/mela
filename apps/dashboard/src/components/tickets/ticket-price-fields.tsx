'use client';

import { Label, Paragraph, RadioGroup } from '@heroui/react';
import {
  priceLimits,
  TICKET_KINDS,
  type CurrencyCode,
  type EventView,
  type PoolView,
  type TicketKind,
} from '@mela/contracts';
import { currencySymbol, formatMoney } from '@mela/i18n';
import { money, parseAmount, quoteTicket } from '@mela/pricing';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { Controller, type Control } from 'react-hook-form';

import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormSection } from '../../shared/forms/form-section';
import { useFeeSchedules } from '../../shared/plan/plan-provider';

import { radioOptions } from './radio-options';
import type { TicketFormValues } from './ticket-form';

export type QuotePreviewProps = {
  kind: TicketKind;
  price: string;
  feeMode: EventView['feeMode'];
  currency: CurrencyCode;
};

function QuotePreview({ kind, price, feeMode, currency }: QuotePreviewProps) {
  const t = useTranslations('ticketDrawer.price');
  const feeScheduleFor = useFeeSchedules();
  const amount = kind === 'FREE' ? 0 : parseAmount(price);
  const display = (amountMinor: number) => formatMoney(money(amountMinor, currency));

  if (amount === null || amount > priceLimits(currency).maxMinor) {
    return null;
  }

  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(
    amount,
    feeMode,
    feeScheduleFor(currency),
  );

  return (
    <Paragraph size="sm" className="text-muted">
      {t(kind === 'DONATION' ? 'quoteDonation' : 'quote', {
        buyerPays: display(buyerPaysMinor),
        receives: display(organiserReceivesMinor),
      })}
    </Paragraph>
  );
}

export type TicketPriceFieldsProps = {
  control: Control<TicketFormValues>;
  event: EventView;
  kind: TicketKind;
  /** The shared pools this ticket can draw its places from. */
  pools: PoolView[];
  /** What is typed in the price field, so the quote follows as someone types. */
  price: string;
};

/**
 * How buyers pay and how many places there are. The quote under the price is worked out with the
 * same `packages/pricing` the API uses, so what an organiser is shown here is what a buyer will be
 * charged.
 */
export function TicketPriceFields({ control, event, kind, pools, price }: TicketPriceFieldsProps) {
  const t = useTranslations('ticketDrawer.price');
  const labels = useTranslations('ticketLabels');
  const symbol = currencySymbol(event.currency);

  return (
    <>
      <FormSection title={t('section')}>
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <RadioGroup
              name={field.name}
              orientation="horizontal"
              value={field.value}
              onChange={field.onChange}
            >
              <Label>{t('howBuyersPay')}</Label>
              {radioOptions(TICKET_KINDS, (value) => labels(`kind.${value}`))}
            </RadioGroup>
          )}
        />
        {kind !== 'FREE' && (
          <FormTextField
            control={control}
            name="price"
            label={t(kind === 'DONATION' ? 'minimum' : 'price', { symbol })}
          />
        )}
        <QuotePreview currency={event.currency} feeMode={event.feeMode} kind={kind} price={price} />
      </FormSection>

      <FormSection title={t('available')}>
        <FormTextField
          control={control}
          name="ownCapacity"
          label={t('quantity')}
          isRequired={false}
          description={t('quantityHint')}
        />
        {pools.length > 0 && (
          <FormMultiSelectField
            control={control}
            name="poolIds"
            label={t('pools')}
            placeholder={t('noPools')}
            description={t('poolsHint')}
            options={pools.map(({ id, name }) => ({ value: id, label: name }))}
          />
        )}
      </FormSection>
    </>
  );
}
