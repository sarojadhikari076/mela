'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import {
  Button,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  Form,
  Paragraph,
  Spinner,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  promoCodesControllerCreate,
  promoCodesControllerExportCodes,
  promoCodesControllerGenerate,
  promoCodesControllerUpdate,
} from '@ticketpulse/api-client';
import {
  MAX_PROMO_BATCH,
  type PromoBatchInput,
  type PromoBatchResult,
  type PromoCodeInput,
  type PromoCodeView,
  type TicketTypeView,
} from '@ticketpulse/contracts';
import { formatCount, formatPlural } from '@ticketpulse/i18n';
import { formatAmount, parseAmount } from '@ticketpulse/pricing';
import { FormTextField, Problem } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';
import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import { SideDrawer } from '../../shared/side-drawer';

import {
  batchSchema,
  CONFLICT,
  DEFAULT_BATCH_USES,
  FORM_ID,
  limitOf,
  singleSchema,
  type FormValues,
} from './promo-code-form';
import { PromoCodeTerms } from './promo-code-terms';

export type PromoCodeDrawerProps = {
  organizationId: string;
  eventId: string;
  timezone: string;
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
  tickets,
  promoCode,
  isBatch = false,
  onClose,
}: PromoCodeDrawerProps) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const [generated, setGenerated] = useState<PromoBatchResult | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const addTitle = isBatch ? 'Generate promo codes' : 'Add promo code';
  const title = promoCode ? `Edit ${promoCode.code}` : addTitle;
  const toWallClock = (instant: string | null | undefined) =>
    instant ? instantToWallClock(instant, timezone) : '';
  const toInstant = (wallClock: string) =>
    wallClock ? wallClockToInstant(wallClock, timezone) : null;
  const isLocked = (promoCode?.used ?? 0) > 0;
  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(isBatch ? batchSchema : singleSchema),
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
  const discountType = useWatch({ control, name: 'discountType' });

  const path = { orgId: organizationId, eventId };

  async function save(values: FormValues) {
    setProblem(null);

    const terms = {
      discountType: values.discountType,
      value: parseAmount(values.value) ?? 0,
      currency: promoCode?.currency ?? ('GBP' as const),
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
        setProblem(result.ok ? null : result.message);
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
      toast.success(`${result.data.code} saved`);
      onClose();
      router.refresh();
    } else if (!result.ok) {
      // Only an edit sends a version, so only an edit can conflict.
      setProblem(result.status === 409 ? CONFLICT : result.message);
    }
  }

  async function download(name: string) {
    setIsDownloading(true);

    const failure = await downloadCsv(`promo-codes ${name}`, () =>
      promoCodesControllerExportCodes({
        client: browserApi,
        path,
        query: { batch: name },
        parseAs: 'text',
      }),
    );

    if (failure) {
      setProblem(failure);
    }

    setIsDownloading(false);
  }

  if (generated) {
    return (
      <SideDrawer label="Codes ready" width="md" onClose={onClose}>
        <DrawerCloseTrigger />
        <DrawerHeader>
          <DrawerHeading>{formatPlural(generated.created, 'code')} ready</DrawerHeading>
        </DrawerHeader>
        <DrawerBody className="flex flex-col gap-3">
          <Paragraph size="sm" className="text-muted">
            Download them to print or mail merge. You can find them again any time under{' '}
            {generated.name} in Promotions.
          </Paragraph>
          {problem && <Problem message={problem} />}
        </DrawerBody>
        <DrawerFooter className="flex-col items-stretch">
          <Button fullWidth isPending={isDownloading} onPress={() => void download(generated.name)}>
            {({ isPending }) => (
              <>
                {isPending ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <ArrowDownToLine aria-hidden />
                )}
                Download codes
              </>
            )}
          </Button>
          <Button fullWidth variant="ghost" onPress={onClose}>
            Done
          </Button>
        </DrawerFooter>
      </SideDrawer>
    );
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
          {isBatch ? (
            <>
              <FormTextField
                control={control}
                name="batchName"
                label="Batch name"
                description="For finding these later, such as Street team or Local press."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormTextField
                  control={control}
                  name="prefix"
                  label="Prefix"
                  description="Each code starts with this, like STREET-7KD2MPXQ."
                />
                <FormTextField
                  control={control}
                  name="quantity"
                  label="How many"
                  description={`Up to ${formatCount(MAX_PROMO_BATCH)} at a time.`}
                />
              </div>
            </>
          ) : (
            <FormTextField
              control={control}
              name="code"
              label="Code"
              description="What buyers type. Letters, numbers, hyphens and underscores."
              isDisabled={isLocked}
            />
          )}
          <PromoCodeTerms
            control={control}
            discountType={discountType}
            isBatch={isBatch}
            isLocked={isLocked}
            tickets={tickets}
          />
        </Form>
      </DrawerBody>
      <DrawerFooter className="flex-col items-stretch">
        {problem && <Problem message={problem} />}
        <Button fullWidth form={FORM_ID} type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending && <Spinner color="current" size="sm" />}
              {promoCode ? 'Save changes' : addTitle}
            </>
          )}
        </Button>
      </DrawerFooter>
    </SideDrawer>
  );
}
