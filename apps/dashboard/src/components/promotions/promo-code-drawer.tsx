'use client';

import {
  Button,
  Checkbox,
  CheckboxGroup,
  Description,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  Form,
  Label,
  Paragraph,
  Spinner,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { promoCodesControllerCreate, promoCodesControllerUpdate } from '@ticketpulse/api-client';
import {
  PROMO_DISCOUNT_TYPES,
  promoCodeTextSchema,
  type PromoCodeInput,
  type PromoCodeView,
  type TicketTypeView,
} from '@ticketpulse/contracts';
import { formatAmount, parseAmount } from '@ticketpulse/pricing';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser-api';
import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import { DateTimeField } from '../date-time-field';
import { FormError } from '../form-error';
import { FormSelectField } from '../form-select-field';
import { FormSwitch } from '../form-switch';
import { FormTextField } from '../form-text-field';
import { SideDrawer } from '../side-drawer';

const FORM_ID = 'promo-code-form';
const UNREACHABLE = "We couldn't reach the server. Nothing has been saved.";
const LIMIT = /^([1-9][0-9]{0,6})?$/;
const LIMIT_MESSAGE = 'Enter a whole number, or leave it empty for no limit';
const WHOLE_PERCENT_BP = 10_000;

const TYPE_LABELS = { PERCENT: 'Percentage off', FIXED: 'Fixed amount off each ticket' } as const;
const TYPE_OPTIONS = PROMO_DISCOUNT_TYPES.map((value) => ({ value, label: TYPE_LABELS[value] }));

const formSchema = z
  .object({
    code: promoCodeTextSchema,
    discountType: z.enum(PROMO_DISCOUNT_TYPES),
    value: z.string(),
    ticketTypeIds: z.array(z.string()),
    startsAt: z.string(),
    endsAt: z.string(),
    maxUses: z.string().regex(LIMIT, LIMIT_MESSAGE),
    maxPerCustomer: z.string().regex(LIMIT, LIMIT_MESSAGE),
    isActive: z.boolean(),
  })
  .superRefine(({ discountType, value, startsAt, endsAt }, context) => {
    const amount = parseAmount(value);

    if (amount === null || amount <= 0) {
      context.addIssue({ code: 'custom', path: ['value'], message: 'Enter an amount above zero' });
    } else if (discountType === 'PERCENT' && amount > WHOLE_PERCENT_BP) {
      context.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'A discount can’t be more than 100%',
      });
    }

    if (startsAt && endsAt && endsAt <= startsAt) {
      context.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'End the code after it starts',
      });
    }
  });

type FormValues = z.infer<typeof formSchema>;

const limitOf = (text: string) => (text === '' ? null : Number(text));

export function PromoCodeDrawer({
  organizationId,
  eventId,
  timezone,
  tickets,
  promoCode,
  onClose,
}: {
  organizationId: string;
  eventId: string;
  timezone: string;
  tickets: TicketTypeView[];
  promoCode?: PromoCodeView;
  onClose: () => void;
}) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const title = promoCode ? `Edit ${promoCode.code}` : 'Add promo code';
  const toWallClock = (instant: string | null | undefined) =>
    instant ? instantToWallClock(instant, timezone) : '';
  const toInstant = (wallClock: string) =>
    wallClock ? wallClockToInstant(wallClock, timezone) : null;
  const isLocked = (promoCode?.used ?? 0) > 0;
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      code: promoCode?.code ?? '',
      discountType: promoCode?.discountType ?? 'PERCENT',
      value: promoCode ? formatAmount(promoCode.value) : '',
      ticketTypeIds: promoCode?.ticketTypeIds ?? [],
      startsAt: toWallClock(promoCode?.startsAt),
      endsAt: toWallClock(promoCode?.endsAt),
      maxUses: promoCode?.maxUses?.toString() ?? '',
      maxPerCustomer: promoCode?.maxPerCustomer?.toString() ?? '',
      isActive: promoCode?.isActive ?? true,
    },
    mode: 'onTouched',
  });
  const discountType = useWatch({ control, name: 'discountType' });

  async function save(values: FormValues) {
    setProblem(null);

    const body: PromoCodeInput = {
      code: values.code,
      discountType: values.discountType,
      value: parseAmount(values.value) ?? 0,
      currency: promoCode?.currency ?? 'GBP',
      ticketTypeIds: values.ticketTypeIds,
      startsAt: toInstant(values.startsAt),
      endsAt: toInstant(values.endsAt),
      maxUses: limitOf(values.maxUses),
      maxPerCustomer: limitOf(values.maxPerCustomer),
      isActive: values.isActive,
    };
    const path = { orgId: organizationId, eventId };

    try {
      const { data, error } = promoCode
        ? await promoCodesControllerUpdate({
            client: browserApi,
            path: { ...path, promoCodeId: promoCode.id },
            headers: { 'If-Match': String(promoCode.version) },
            body,
          })
        : await promoCodesControllerCreate({ client: browserApi, path, body });

      if (!data) {
        setProblem((error as { title?: string } | undefined)?.title ?? UNREACHABLE);
        return;
      }

      toast.success(`${data.code} saved`);
      onClose();
      router.refresh();
    } catch {
      setProblem(UNREACHABLE);
    }
  }

  return (
    <SideDrawer label={title} width="md" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>{title}</DrawerHeading>
      </DrawerHeader>
      <DrawerBody>
        <Form
          className="flex flex-col gap-4 p-1"
          id={FORM_ID}
          validationBehavior="aria"
          onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
        >
          {isLocked && (
            <Paragraph size="sm" className="text-muted">
              This code has been used, so its name and discount are locked. You can still change its
              dates, limits and tickets, or pause it.
            </Paragraph>
          )}
          <FormTextField
            control={control}
            name="code"
            label="Code"
            description="What buyers type. Letters, numbers, hyphens and underscores."
            isDisabled={isLocked}
          />
          {!isLocked && (
            <FormSelectField
              control={control}
              name="discountType"
              label="Discount"
              options={TYPE_OPTIONS}
            />
          )}
          <FormTextField
            control={control}
            name="value"
            label={discountType === 'PERCENT' ? 'Percentage off' : 'Amount off each ticket (£)'}
            isDisabled={isLocked}
          />
          <Controller
            control={control}
            name="ticketTypeIds"
            render={({ field }) => (
              <CheckboxGroup value={field.value} onChange={field.onChange}>
                <Label>Applies to</Label>
                <Description>Tick none for every ticket.</Description>
                {tickets.map(({ id, name }) => (
                  <Checkbox key={id} value={id}>
                    <Checkbox.Content>
                      <Checkbox.Control>
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      <Label>{name}</Label>
                    </Checkbox.Content>
                  </Checkbox>
                ))}
              </CheckboxGroup>
            )}
          />
          <DateTimeField control={control} name="startsAt" label="Starts" isRequired={false} />
          <DateTimeField control={control} name="endsAt" label="Ends" isRequired={false} />
          <FormTextField
            control={control}
            name="maxUses"
            label="Total uses"
            description="One use is one order. Leave empty for no limit."
            isRequired={false}
          />
          <FormTextField
            control={control}
            name="maxPerCustomer"
            label="Uses per customer"
            description="Counted by email address. Leave empty for no limit."
            isRequired={false}
          />
          <FormSwitch
            control={control}
            name="isActive"
            label="Active"
            description="Pause a code to stop it working without losing it."
          />
        </Form>
      </DrawerBody>
      <DrawerFooter className="flex-col items-stretch">
        {problem && <FormError message={problem} />}
        <Button fullWidth form={FORM_ID} type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending && <Spinner color="current" size="sm" />}
              {promoCode ? 'Save changes' : 'Add promo code'}
            </>
          )}
        </Button>
      </DrawerFooter>
    </SideDrawer>
  );
}
