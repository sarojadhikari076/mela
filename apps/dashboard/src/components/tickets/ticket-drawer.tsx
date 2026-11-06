'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import {
  Button,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  Form,
  Spinner,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  ticketTypesControllerCreate,
  ticketTypesControllerUpdate,
} from '@ticketpulse/api-client';
import {
  TICKET_ITEM_TYPES,
  type CategoryView,
  type EventView,
  type OptionGroupView,
  type PoolView,
} from '@ticketpulse/contracts';
import { FormTextField, Problem } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { uploadImage } from '../../lib/browser/upload-image';
import { TICKET_ITEM_TYPE_LABELS } from '../../lib/labels/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';
import { FormSection } from '../../shared/forms/form-section';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { ImagePicker } from '../../shared/forms/image-picker';
import { SideDrawer } from '../../shared/side-drawer';

import { TicketAdvancedFields } from './ticket-advanced-fields';
import { ticketFormSchema, toFormValues, toInput, type TicketFormValues } from './ticket-form';
import { TicketPriceFields } from './ticket-price-fields';
import { TicketSalesRules } from './ticket-sales-rules';

const FORM_ID = 'ticket-form';
const CONFLICT = 'Someone else changed this ticket. Close this and open it again.';
const CAPACITY_TOO_LOW = "You can't go below the number already sold or held.";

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
  const [formError, setFormError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState(ticket?.imageUrl ?? null);
  const { control, handleSubmit, formState, setError, setValue } = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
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

    const body = toInput(values, event.timezone);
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
      toast.success(ticket ? 'Ticket saved' : 'Ticket added');
      onClose();
      router.refresh();
    } else if (result.code === 'POOL_CAPACITY_TOO_LOW') {
      setError('ownCapacity', { message: CAPACITY_TOO_LOW });
    } else {
      setFormError(result.status === 409 ? CONFLICT : result.message);
    }
  }

  const title = ticket ? 'Edit ticket' : `Add to ${category.name}`;

  return (
    <SideDrawer label={title} width="md" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>{title}</DrawerHeading>
      </DrawerHeader>
      <DrawerBody>
        <Form
          className="flex flex-col gap-8 p-1"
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
          <FormSection title="What you're selling">
            <FormSelectField
              control={control}
              name="itemType"
              label="Type"
              description="Only entry tickets get a QR code that lets someone in."
              options={TICKET_ITEM_TYPES.map((value) => ({
                value,
                label: TICKET_ITEM_TYPE_LABELS[value],
              }))}
            />
            <FormTextField control={control} name="name" label="Name" />
            <FormTextField
              control={control}
              multiline
              name="description"
              label="Description"
              isRequired={false}
            />
            <ImagePicker
              label="Image"
              description="Shown beside the ticket on your event page, and saved with the ticket."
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
      </DrawerBody>
      <DrawerFooter className="flex-col items-stretch">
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
              {ticket ? 'Save changes' : 'Add ticket'}
            </>
          )}
        </Button>
      </DrawerFooter>
    </SideDrawer>
  );
}
