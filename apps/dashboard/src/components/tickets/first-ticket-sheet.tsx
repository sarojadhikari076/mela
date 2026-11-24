'use client';

import { Plus } from '@gravity-ui/icons';
import { Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  ticketCategoriesControllerCreate,
  ticketTypesControllerCreate,
} from '@mela/api-client';
import { MAX_POOL_CAPACITY, type CategoryView, type EventView } from '@mela/contracts';
import { currencySymbol, formatMoney } from '@mela/i18n';
import { money, parseAmount, quoteTicket } from '@mela/pricing';
import { Form, FormSheet, FormTextField, PendingButton, Problem } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { FormSwitch } from '../../shared/forms/form-switch';
import { useFeeSchedules } from '../../shared/plan/plan-provider';
import { TextLink } from '../../shared/text-link';

import { toFormValues, toInput } from './ticket-form';

type Words = ReturnType<typeof useTranslations<'firstTicket.errors'>>;

const firstTicketSchema = (t: Words) =>
  z
    .object({
      name: z.string().trim().min(1, t('name')),
      isFree: z.boolean(),
      price: z.string(),
      quantity: z
        .string()
        .regex(/^\d+$/, t('quantity'))
        .refine((value) => Number(value) >= 1 && Number(value) <= MAX_POOL_CAPACITY, t('quantity')),
    })
    .refine(({ isFree, price }) => isFree || (parseAmount(price) ?? 0) > 0, {
      path: ['price'],
      message: t('price'),
    });

type FirstTicketValues = z.infer<ReturnType<typeof firstTicketSchema>>;

export type FirstTicketSheetProps = {
  organizationId: string;
  event: EventView;
  categories: readonly CategoryView[];
  /** False while the event's currency can't be paid online, so a paid ticket sells at the door. */
  sellsOnline: boolean;
};

type PriceRowProps = {
  control: Control<FirstTicketValues>;
  event: EventView;
  sellsOnline: boolean;
};

/** The price with a Free switch beside it, and what buyers pay all-in, live, under it. */
function PriceRow({ control, event, sellsOnline }: PriceRowProps) {
  const t = useTranslations('firstTicket');
  const feeScheduleFor = useFeeSchedules();
  const [isFree, price] = useWatch({ control, name: ['isFree', 'price'] });
  const priceMinor = isFree ? 0 : (parseAmount(price) ?? 0);
  const { buyerPaysMinor } = quoteTicket(priceMinor, event.feeMode, feeScheduleFor(event.currency));
  const hint = sellsOnline
    ? t('buyersPay', { amount: formatMoney(money(buyerPaysMinor, event.currency)) })
    : t('doorOnly');

  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        <FormTextField
          control={control}
          description={priceMinor > 0 ? hint : undefined}
          inputMode="decimal"
          isDisabled={isFree}
          isRequired={!isFree}
          label={t('price')}
          name="price"
          prefix={currencySymbol(event.currency)}
        />
      </div>
      <div className="pt-7">
        <FormSwitch control={control} label={t('free')} name="isFree" />
      </div>
    </div>
  );
}

/**
 * The first ticket, asked as three things with defaults (doc 22's onboarding, 2.4), straight after
 * the draft is made. "More options" is the full ticket board. A paid ticket in a currency that
 * can't be paid online yet sells through staff only, so the event can still publish and sell.
 */
export function FirstTicketSheet({
  organizationId,
  event,
  categories,
  sellsOnline,
}: FirstTicketSheetProps) {
  const t = useTranslations('firstTicket');
  const errors = useTranslations('firstTicket.errors');
  const router = useRouter();
  const sayProblem = useProblem();
  const [formError, setFormError] = useState<string | null>(null);
  // The column a failed attempt already made, so trying again uses it rather than making a second.
  const madeCategory = useRef<string | undefined>(undefined);
  const resolver = useMemo(() => zodResolver(firstTicketSchema(errors)), [errors]);
  const { control, formState, handleSubmit } = useForm<FirstTicketValues>({
    resolver,
    defaultValues: { name: t('nameDefault'), isFree: false, price: '', quantity: '100' },
    mode: 'onTouched',
  });
  const close = () => {
    router.replace(`/events/${event.slug}` as Route, { scroll: false });
  };

  async function add(values: FirstTicketValues) {
    setFormError(null);

    const path = { orgId: organizationId, eventId: event.id };
    let categoryId = categories[0]?.id ?? madeCategory.current;

    // A new event has no columns yet, so its first ticket brings one.
    if (categoryId === undefined) {
      const made = await attempt(() =>
        ticketCategoriesControllerCreate({
          client: browserApi,
          path,
          body: { name: t('category'), description: '' },
        }),
      );

      if (!made.ok || !made.data) {
        setFormError(made.ok ? null : sayProblem(made));
        return;
      }

      categoryId = made.data.id;
      madeCategory.current = categoryId;
    }

    const body = toInput(
      {
        ...toFormValues(undefined, categoryId, event.timezone),
        name: values.name,
        kind: values.isFree ? 'FREE' : 'PAID',
        price: values.isFree ? '' : values.price,
        ownCapacity: values.quantity,
        visibility: values.isFree || sellsOnline ? 'PUBLIC' : 'STAFF_ONLY',
      },
      event.timezone,
      event.currency,
    );
    const result = await attempt(() =>
      ticketTypesControllerCreate({ client: browserApi, path, body }),
    );

    if (!result.ok) {
      setFormError(sayProblem(result));
      return;
    }

    toast.success(t('added'));
    close();
    router.refresh();
  }

  return (
    <FormSheet title={t('title')} onClose={close}>
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(submitEvent) => void handleSubmit(add)(submitEvent)}
      >
        {formError && <Problem message={formError} />}
        <FormTextField control={control} label={t('name')} name="name" />
        <PriceRow control={control} event={event} sellsOnline={sellsOnline} />
        <FormTextField
          control={control}
          inputMode="numeric"
          label={t('quantity')}
          name="quantity"
        />
        <div className="flex items-center justify-between gap-3 pt-2">
          <Paragraph size="sm">
            <TextLink href={`/events/${event.slug}/tickets` as Route}>{t('more')}</TextLink>
          </Paragraph>
          <PendingButton icon={Plus} isPending={formState.isSubmitting} type="submit">
            {t('add')}
          </PendingButton>
        </div>
      </Form>
    </FormSheet>
  );
}
