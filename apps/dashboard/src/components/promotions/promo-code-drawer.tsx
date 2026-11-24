'use client';

import {
  Button,
  Form,
  Paragraph,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  Spinner,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  promoCodesControllerCreate,
  promoCodesControllerGenerate,
  promoCodesControllerUpdate,
} from '@mela/api-client';
import {
  MAX_PROMO_BATCH,
  type PromoBatchInput,
  type PromoBatchResult,
  type PromoCodeInput,
  type PromoCodeView,
  type TicketTypeView,
  type CurrencyCode,
} from '@mela/contracts';
import { formatAmount, parseAmount } from '@mela/pricing';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { useResolver } from '../../lib/browser/use-resolver';
import { useStaleProblem } from '../../lib/browser/use-stale-problem';
import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import { useUnsavedGuard } from '../../shared/forms/use-unsaved-guard';

import {
  batchSchema,
  DEFAULT_BATCH_USES,
  FORM_ID,
  limitOf,
  singleSchema,
  type FormValues,
} from './promo-code-form';
import { PromoCodeTerms } from './promo-code-terms';
import { PromoCodesReady } from './promo-codes-ready';

export type PromoCodeDrawerProps = {
  organizationId: string;
  eventId: string;
  timezone: string;
  /** The event's currency, which a fixed amount off is in (decision 430). */
  currency: CurrencyCode;
  tickets: TicketTypeView[];
  promoCode?: PromoCodeView;
  /** Generates many codes on these terms, in place of one the organiser names. */
  isBatch?: boolean;
  onClose: () => void;
};

export function PromoCodeDrawer({
  organizationId,
  eventId,
  timezone,
  currency,
  tickets,
  promoCode,
  isBatch = false,
  onClose,
}: PromoCodeDrawerProps) {
  const router = useRouter();
  const t = useTranslations('promotions.drawer');
  const form = useTranslations('promotions.form');
  // Only an edit sends a version, so only an edit can conflict.
  const sayFailure = useStaleProblem(form('conflict'));
  const [problem, setProblem] = useState<string | null>(null);
  const [generated, setGenerated] = useState<PromoBatchResult | null>(null);
  const addTitle = isBatch ? t('generateTitle') : t('addTitle');
  const title = promoCode ? t('editTitle', { code: promoCode.code }) : addTitle;
  const toWallClock = (instant: string | null | undefined) =>
    instant ? instantToWallClock(instant, timezone) : '';
  const toInstant = (wallClock: string) =>
    wallClock ? wallClockToInstant(wallClock, timezone) : null;
  const isLocked = (promoCode?.used ?? 0) > 0;
  const resolver = useMemo(
    () => zodResolver(isBatch ? batchSchema(form) : singleSchema(form)),
    [isBatch, form],
  );
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: useResolver(resolver),
    defaultValues: {
      code: promoCode?.code ?? '',
      batchName: '',
      prefix: '',
      quantity: '',
      discountType: promoCode?.discountType ?? 'PERCENT',
      value: promoCode ? formatAmount(promoCode.value) : '',
      ticketTypeIds: promoCode?.ticketTypeIds ?? [],
      startsAt: toWallClock(promoCode?.startsAt),
      endsAt: toWallClock(promoCode?.endsAt),
      maxUses: promoCode?.maxUses?.toString() ?? (isBatch ? DEFAULT_BATCH_USES : ''),
      maxPerCustomer: promoCode?.maxPerCustomer?.toString() ?? '',
      isActive: promoCode?.isActive ?? true,
    },
    mode: 'onTouched',
  });
  const guard = useUnsavedGuard(formState.isDirty, onClose);
  const discountType = useWatch({ control, name: 'discountType' });

  const path = { orgId: organizationId, eventId };

  async function save(values: FormValues) {
    setProblem(null);

    const terms = {
      discountType: values.discountType,
      value: parseAmount(values.value) ?? 0,
      currency,
      ticketTypeIds: values.ticketTypeIds,
      startsAt: toInstant(values.startsAt),
      endsAt: toInstant(values.endsAt),
      maxUses: limitOf(values.maxUses),
      maxPerCustomer: limitOf(values.maxPerCustomer),
      isActive: values.isActive,
    };

    if (isBatch) {
      const body: PromoBatchInput = {
        ...terms,
        name: values.batchName,
        prefix: values.prefix,
        quantity: Number(values.quantity),
      };
      const result = await attempt(() =>
        promoCodesControllerGenerate({ client: browserApi, path, body }),
      );

      if (result.ok && result.data) {
        setGenerated(result.data);
        router.refresh();
      } else {
        setProblem(result.ok ? null : sayFailure(result));
      }

      return;
    }

    const body: PromoCodeInput = { ...terms, code: values.code };
    const result = await attempt(() =>
      promoCode
        ? promoCodesControllerUpdate({
            client: browserApi,
            path: { ...path, promoCodeId: promoCode.id },
            headers: { 'If-Match': String(promoCode.version) },
            body,
          })
        : promoCodesControllerCreate({ client: browserApi, path, body }),
    );

    if (result.ok && result.data) {
      toast.success(t('saved', { code: result.data.code }));
      onClose();
      router.refresh();
    } else if (!result.ok) {
      setProblem(sayFailure(result));
    }
  }

  if (generated) {
    return <PromoCodesReady generated={generated} path={path} onClose={onClose} />;
  }

  return (
    <>
      <SheetPanel label={title} shouldClose={guard.shouldClose} width="md" onClose={onClose}>
        <SheetHeader>
          <SheetHeading>{title}</SheetHeading>
        </SheetHeader>
        <SheetBody>
          <Form
            className="flex flex-col gap-4"
            id={FORM_ID}
            validationBehavior="aria"
            onSubmit={(submitEvent) => void handleSubmit(save)(submitEvent)}
          >
            {isLocked && (
              <Paragraph size="sm" className="text-muted">
                {t('locked')}
              </Paragraph>
            )}
            {isBatch ? (
              <>
                <FormTextField
                  control={control}
                  name="batchName"
                  label={t('batchName')}
                  description={t('batchNameHint')}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormTextField
                    control={control}
                    name="prefix"
                    label={t('prefix')}
                    description={t('prefixHint')}
                  />
                  <FormTextField
                    control={control}
                    name="quantity"
                    label={t('howMany')}
                    description={t('howManyHint', { max: MAX_PROMO_BATCH })}
                  />
                </div>
              </>
            ) : (
              <FormTextField
                control={control}
                name="code"
                label={t('code')}
                description={t('codeHint')}
                isDisabled={isLocked}
              />
            )}
            <PromoCodeTerms
              control={control}
              currency={currency}
              discountType={discountType}
              isBatch={isBatch}
              isLocked={isLocked}
              tickets={tickets}
            />
          </Form>
        </SheetBody>
        <SheetFooter className="flex-col items-stretch">
          {problem && <Problem message={problem} />}
          <Button fullWidth form={FORM_ID} type="submit" isPending={formState.isSubmitting}>
            {({ isPending }) => (
              <>
                {isPending && <Spinner color="current" size="sm" />}
                {promoCode ? t('saveChanges') : addTitle}
              </>
            )}
          </Button>
        </SheetFooter>
      </SheetPanel>
      {guard.dialog}
    </>
  );
}
