'use client';

import type { CurrencyCode, PromoDiscountType, TicketTypeView } from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';

import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';

import { typeOptions, type FormValues } from './promo-code-form';

export type PromoCodeTermsProps = {
  control: Control<FormValues>;
  discountType: PromoDiscountType;
  /** A batch sets uses per code rather than in total. */
  isBatch: boolean;
  /** A code that has been used keeps its discount, so only its limits can still change. */
  isLocked: boolean;
  tickets: TicketTypeView[];
  /** The event's, which a fixed amount off is in (decision 430). */
  currency: CurrencyCode;
};

/**
 * The terms a code runs on, which are the same for one code and for a batch: the discount, which
 * tickets it applies to, when it runs, how many times it may be used, and whether it is on.
 */
export function PromoCodeTerms({
  control,
  discountType,
  isBatch,
  isLocked,
  tickets,
  currency,
}: PromoCodeTermsProps) {
  const t = useTranslations('promotions.terms');
  const form = useTranslations('promotions.form');

  return (
    <>
      {!isLocked && (
        <FormSelectField
          control={control}
          name="discountType"
          label={t('discount')}
          options={typeOptions(form)}
        />
      )}
      <FormTextField
        control={control}
        name="value"
        label={
          discountType === 'PERCENT'
            ? t('percentOff')
            : t('amountOff', { symbol: currencySymbol(currency) })
        }
        isDisabled={isLocked}
      />
      <FormMultiSelectField
        control={control}
        name="ticketTypeIds"
        label={t('appliesTo')}
        placeholder={t('everyTicket')}
        description={t('appliesHint')}
        options={tickets.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <DateTimeField control={control} name="startsAt" label={t('starts')} isRequired={false} />
      <DateTimeField control={control} name="endsAt" label={t('ends')} isRequired={false} />
      <FormTextField
        control={control}
        name="maxUses"
        label={isBatch ? t('usesEach') : t('totalUses')}
        description={t('usesHint')}
        isRequired={false}
      />
      <FormTextField
        control={control}
        name="maxPerCustomer"
        label={t('perCustomer')}
        description={t('perCustomerHint')}
        isRequired={false}
      />
      <FormSwitch
        control={control}
        name="isActive"
        label={t('active')}
        description={t('activeHint')}
      />
    </>
  );
}
