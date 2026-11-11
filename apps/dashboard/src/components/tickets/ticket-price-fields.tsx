'use client';

import { Label, Paragraph, Radio, RadioGroup } from '@heroui/react';
import {
  priceLimits,
  TICKET_KINDS,
  type CurrencyCode,
  type EventView,
  type PoolView,
  type TicketKind,
} from '@mela/contracts';
import { currencySymbol, formatMoney } from '@mela/i18n';
import { feeScheduleFor, money, parseAmount, quoteTicket } from '@mela/pricing';
import { FormTextField } from '@mela/ui';
import { Controller, type Control } from 'react-hook-form';

import { TICKET_KIND_LABELS } from '../../lib/labels/ticket-labels';
import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormSection } from '../../shared/forms/form-section';

import type { TicketFormValues } from './ticket-form';

export type QuotePreviewProps = {
  kind: TicketKind;
  price: string;
  feeMode: EventView['feeMode'];
  currency: CurrencyCode;
};

function QuotePreview({ kind, price, feeMode, currency }: QuotePreviewProps) {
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
      {kind === 'DONATION' ? 'At the minimum, buyers pay' : 'Buyers pay'} {display(buyerPaysMinor)}.
      You receive {display(organiserReceivesMinor)}, before any payment processing fee.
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
  return (
    <>
      <FormSection title="Price">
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
              <Label>How buyers pay</Label>
              {TICKET_KINDS.map((value) => (
                <Radio key={value} value={value}>
                  <Radio.Content>
                    <Radio.Control>
                      <Radio.Indicator />
                    </Radio.Control>
                    {TICKET_KIND_LABELS[value]}
                  </Radio.Content>
                </Radio>
              ))}
            </RadioGroup>
          )}
        />
        {kind !== 'FREE' && (
          <FormTextField
            control={control}
            name="price"
            label={`${kind === 'DONATION' ? 'Minimum amount' : 'Price'} (${currencySymbol(event.currency)})`}
          />
        )}
        <QuotePreview currency={event.currency} feeMode={event.feeMode} kind={kind} price={price} />
      </FormSection>

      <FormSection title="How many are available">
        <FormTextField
          control={control}
          name="ownCapacity"
          label="Quantity"
          isRequired={false}
          description="The most you'll sell of this. Leave blank if shared capacity is the only limit."
        />
        {pools.length > 0 && (
          <FormMultiSelectField
            control={control}
            name="poolIds"
            label="Also counts towards"
            placeholder="No shared capacity"
            description="Each sale uses one place in every pool you choose."
            options={pools.map(({ id, name }) => ({ value: id, label: name }))}
          />
        )}
      </FormSection>
    </>
  );
}
