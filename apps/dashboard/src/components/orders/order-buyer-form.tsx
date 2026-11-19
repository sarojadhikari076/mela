'use client';

import { Button, Form, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, ordersControllerUpdateBuyer } from '@mela/api-client';
import {
  type OrderDetail,
  orderDetailSchema,
  type UpdateOrderBuyer,
  updateOrderBuyerSchema,
} from '@mela/contracts';
import { applyFieldProblems, FormTextField, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { useResolver, useSayFieldProblem } from '../../lib/browser/use-resolver';

type BuyerFields = z.input<typeof updateOrderBuyerSchema>;

const RESOLVER = zodResolver(updateOrderBuyerSchema);

export type OrderBuyerFormProps = {
  organizationId: string;
  order: OrderDetail;
  onDone: (order: OrderDetail) => void;
  onBack: () => void;
};

/** A fix to who bought this. The tickets, prices and answers stay exactly as they were. */
export function OrderBuyerForm({ organizationId, order, onDone, onBack }: OrderBuyerFormProps) {
  const t = useTranslations('orderForm');
  const tCommon = useTranslations('common');
  const sayProblem = useProblem();
  const [problem, setProblem] = useState<string | null>(null);
  const sayField = useSayFieldProblem();
  const form = useForm<BuyerFields, unknown, UpdateOrderBuyer>({
    resolver: useResolver(RESOLVER),
    defaultValues: {
      ...order.nameFields,
      email: order.email,
      phone: order.phone,
      ...order.addressFields,
      country: updateOrderBuyerSchema.shape.country.safeParse(order.addressFields.country).data,
    },
  });
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = form;

  const save = handleSubmit(async (values) => {
    setProblem(null);

    const result = await attempt(() =>
      ordersControllerUpdateBuyer({
        client: browserApi,
        path: { orgId: organizationId, orderId: order.id },
        headers: { 'If-Match': String(order.version) },
        body: values,
      }),
    );

    if (!result.ok) {
      // The version went out of date while this was open, so saving would write over whoever got
      // there first. The API refuses it, and this says so instead of showing its bare words.
      if (result.status === 409) {
        setProblem(t('conflict'));
      } else if (!applyFieldProblems(form, result.fields, sayField)) {
        setProblem(sayProblem(result));
      }

      return;
    }

    toast.success(t('buyerSaved'));
    onDone(orderDetailSchema.parse(result.data));
  });

  return (
    <Form className="flex flex-col gap-4" onSubmit={(event) => void save(event)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormTextField
          autoComplete="off"
          control={control}
          label={t('firstName')}
          name="firstName"
        />
        <FormTextField autoComplete="off" control={control} label={t('lastName')} name="lastName" />
      </div>
      <FormTextField
        autoComplete="off"
        control={control}
        description={t('buyerEmailHint')}
        label={t('email')}
        name="email"
        type="email"
      />
      <FormTextField
        autoComplete="off"
        control={control}
        isRequired={false}
        label={t('phone')}
        name="phone"
      />
      <FormTextField
        autoComplete="off"
        control={control}
        isRequired={false}
        label={t('address')}
        name="addressLine1"
      />
      <FormTextField
        autoComplete="off"
        control={control}
        isRequired={false}
        label={t('address2')}
        name="addressLine2"
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <FormTextField
          autoComplete="off"
          control={control}
          isRequired={false}
          label={t('city')}
          name="city"
        />
        <FormTextField
          autoComplete="off"
          control={control}
          isRequired={false}
          label={t('postcode')}
          name="postcode"
        />
        <FormTextField
          autoComplete="off"
          control={control}
          description={t('countryHint')}
          isRequired={false}
          label={t('country')}
          name="country"
        />
      </div>
      {problem && <Problem message={problem} />}
      <div className="flex justify-end gap-2">
        <Button variant="tertiary" onPress={onBack}>
          {tCommon('back')}
        </Button>
        <Button isPending={isSubmitting} type="submit">
          {t('saveDetails')}
        </Button>
      </div>
    </Form>
  );
}
