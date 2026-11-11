'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import {
  Button,
  Form,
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
  ticketTypesControllerCreate,
  ticketTypesControllerUpdate,
} from '@mela/api-client';
import {
  TICKET_ITEM_TYPES,
  type CategoryView,
  type EventView,
  type OptionGroupView,
  type PoolView,
} from '@mela/contracts';
import { FormTextField, Problem, SheetPanel } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { uploadImage } from '../../lib/browser/upload-image';
import { useResolver } from '../../lib/browser/use-resolver';
import { useStaleProblem } from '../../lib/browser/use-stale-problem';
import type { BoardTicket } from '../../lib/ticket-timing';
import { FormSection } from '../../shared/forms/form-section';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { ImagePicker } from '../../shared/forms/image-picker';

import { TicketAdvancedFields } from './ticket-advanced-fields';
import { ticketFormSchema, toFormValues, toInput, type TicketFormValues } from './ticket-form';
import { TicketPriceFields } from './ticket-price-fields';
import { TicketSalesRules } from './ticket-sales-rules';

const FORM_ID = 'ticket-form';

/** Advanced fields stay collapsed until they matter, but a problem inside one must show. */
const ADVANCED_FIELDS = ['minPerOrder', 'maxPerOrder', 'minimumAge', 'validFrom', 'validUntil'];

function hasAdvancedError(errors: FieldErrors<TicketFormValues>): boolean {
  return ADVANCED_FIELDS.some((field) => field in errors);
}

export type TicketDrawerProps = {
  organizationId: string;
  event: EventView;
  category: CategoryView;
  pools: PoolView[];
  optionGroups: OptionGroupView[];
  ticketTypes: BoardTicket[];
  ticket?: BoardTicket;
  onClose: () => void;
};

export function TicketDrawer({
  organizationId,
  event,
  category,
  pools,
  optionGroups,
  ticketTypes,
  ticket,
  onClose,
}: TicketDrawerProps) {
  const router = useRouter();
  const t = useTranslations('ticketDrawer');
  const errors = useTranslations('ticketDrawer.errors');
  const labels = useTranslations('ticketLabels');
  const sayFailure = useStaleProblem(t('conflict'));
  const [formError, setFormError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState(ticket?.imageUrl ?? null);
  const resolver = useMemo(
    () => zodResolver(ticketFormSchema(event.currency, errors)),
    [event.currency, errors],
  );
  const { control, handleSubmit, formState, setError, setValue } = useForm<TicketFormValues>({
    resolver: useResolver(resolver),
    defaultValues: toFormValues(ticket, category.id, event.timezone),
    mode: 'onTouched',
  });
  const kind = useWatch({ control, name: 'kind' });
  const price = useWatch({ control, name: 'price' });
  const isAddOn = useWatch({ control, name: 'isAddOn' });

  // An archived ticket stays only if this one already points at it, so its link can be seen.
  const others = ticketTypes.filter(
    ({ id, status }) =>
      id !== ticket?.id &&
      (status !== 'ARCHIVED' || id === ticket?.releaseAfterId || ticket?.parentIds.includes(id)),
  );
  const parents = others.filter(({ saleMode }) => saleMode === 'STANDALONE');

  async function save(values: TicketFormValues) {
    setFormError(null);

    const body = toInput(values, event.timezone, event.currency);
    const path = { orgId: organizationId, eventId: event.id };

    const result = await attempt(() =>
      ticket
        ? ticketTypesControllerUpdate({
            client: browserApi,
            path: { ...path, ticketTypeId: ticket.id },
            headers: { 'If-Match': String(ticket.version) },
            body,
          })
        : ticketTypesControllerCreate({ client: browserApi, path, body }),
    );

    if (result.ok) {
      toast.success(ticket ? t('saved') : t('added'));
      onClose();
      router.refresh();
    } else if (result.code === 'POOL_CAPACITY_TOO_LOW') {
      setError('ownCapacity', { message: t('capacityTooLow') });
    } else {
      setFormError(sayFailure(result));
    }
  }

  const title = ticket ? t('editTitle') : t('addTo', { category: category.name });

  return (
    <SheetPanel label={title} width="md" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{title}</SheetHeading>
      </SheetHeader>
      <SheetBody>
        <Form
          className="flex flex-col gap-8"
          id={FORM_ID}
          validationBehavior="aria"
          onSubmit={(submitEvent) => {
            void handleSubmit(save, (errors) => {
              if (hasAdvancedError(errors)) {
                setAdvancedOpen(true);
              }
            })(submitEvent);
          }}
        >
          <FormSection title={t('selling')}>
            <FormSelectField
              control={control}
              name="itemType"
              label={t('type')}
              description={t('typeHint')}
              options={TICKET_ITEM_TYPES.map((value) => ({
                value,
                label: labels(`itemType.${value}`),
              }))}
            />
            <FormTextField control={control} name="name" label={t('name')} />
            <FormTextField
              control={control}
              multiline
              name="description"
              label={t('description')}
              isRequired={false}
            />
            <ImagePicker
              label={t('image')}
              description={t('imageHint')}
              imageUrl={imageUrl}
              onFile={async (file) => {
                const image = await uploadImage(
                  { orgId: organizationId, eventId: event.id },
                  'TICKET_IMAGE',
                  file,
                );

                setValue('imageId', image.id);
                setImageUrl(image.url);
              }}
              onRemove={() => {
                setValue('imageId', null);
                setImageUrl(null);

                return Promise.resolve();
              }}
            />
          </FormSection>

          <TicketPriceFields
            control={control}
            event={event}
            kind={kind}
            pools={pools}
            price={price}
          />

          <TicketSalesRules
            control={control}
            event={event}
            isAddOn={isAddOn}
            optionGroups={optionGroups}
            others={others}
            parents={parents}
          />

          <TicketAdvancedFields
            control={control}
            isExpanded={advancedOpen}
            onExpandedChange={setAdvancedOpen}
          />
        </Form>
      </SheetBody>
      <SheetFooter className="flex-col items-stretch">
        {/* Beside the button, because a long form can scroll its top out of view. `Problem` is the alert itself, so it needs no wrapper to announce it. */}
        {formError && <Problem message={formError} />}
        <Button fullWidth form={FORM_ID} type="submit" isPending={formState.isSubmitting}>
          {({ isPending }) => (
            <>
              {isPending ? (
                <Spinner color="current" size="sm" />
              ) : ticket ? (
                <FloppyDisk aria-hidden />
              ) : (
                <Plus aria-hidden />
              )}
              {ticket ? t('saveChanges') : t('addTicket')}
            </>
          )}
        </Button>
      </SheetFooter>
    </SheetPanel>
  );
}
