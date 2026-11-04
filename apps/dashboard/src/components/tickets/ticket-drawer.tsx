'use client';

import { FloppyDisk, Plus } from '@gravity-ui/icons';
import {
  Button,
  Disclosure,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  Form,
  Heading,
  Label,
  Paragraph,
  Radio,
  RadioGroup,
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
  MAX_PRICE_MINOR,
  TICKET_ITEM_TYPES,
  TICKET_KINDS,
  TICKET_VISIBILITIES,
  type CategoryView,
  type EventView,
  type OptionGroupView,
  type PoolView,
  type TicketKind,
} from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import { money, parseAmount, quoteTicket, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form';

import { browserApi } from '../../lib/browser-api';
import {
  OPTION_SCOPE_BADGES,
  OPTION_TYPE_BADGES,
  TICKET_ITEM_TYPE_LABELS,
  TICKET_KIND_LABELS,
  TICKET_VISIBILITY_LABELS,
} from '../../lib/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';
import { uploadImage } from '../../lib/upload-image';
import { DateTimeField } from '../date-time-field';
import { FormError } from '../form-error';
import { FormMultiSelectField } from '../form-multi-select-field';
import { FormSelectField, NO_SELECTION } from '../form-select-field';
import { FormSwitch } from '../form-switch';
import { FormTextField } from '../form-text-field';
import { ImagePicker } from '../image-picker';
import { SideDrawer } from '../side-drawer';
import { TextLink } from '../text-link';
import { ticketFormSchema, toFormValues, toInput, type TicketFormValues } from './ticket-form';

const CURRENCY = 'GBP';
const FORM_ID = 'ticket-form';
const CONFLICT = 'Someone else changed this ticket. Close this and open it again.';
const CAPACITY_TOO_LOW = "You can't go below the number already sold or held.";

const display = (amountMinor: number) => formatMoney(money(amountMinor, CURRENCY));

function QuotePreview({
  kind,
  price,
  feeMode,
}: {
  kind: TicketKind;
  price: string;
  feeMode: EventView['feeMode'];
}) {
  const amount = kind === 'FREE' ? 0 : parseAmount(price);

  if (amount === null || amount > MAX_PRICE_MINOR) {
    return null;
  }

  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(
    amount,
    feeMode,
    STANDARD_FEE_SCHEDULE,
  );

  return (
    <Paragraph size="sm" className="text-muted">
      {kind === 'DONATION' ? 'At the minimum, buyers pay' : 'Buyers pay'} {display(buyerPaysMinor)}.
      You receive {display(organiserReceivesMinor)}, before Stripe&apos;s processing fee.
    </Paragraph>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <Heading level={3} className="text-sm font-semibold">
        {title}
      </Heading>
      {children}
    </section>
  );
}

function describeOption({ type, scope, isRequired }: OptionGroupView) {
  return [
    OPTION_TYPE_BADGES[type],
    OPTION_SCOPE_BADGES[scope],
    isRequired ? 'Required' : 'Optional',
  ].join(' · ');
}

/** Advanced fields stay collapsed until they matter, but a problem inside one must show. */
const ADVANCED_FIELDS = ['minPerOrder', 'maxPerOrder', 'minimumAge', 'validFrom', 'validUntil'];

function hasAdvancedError(errors: FieldErrors<TicketFormValues>): boolean {
  return ADVANCED_FIELDS.some((field) => field in errors);
}

export function TicketDrawer({
  organizationId,
  event,
  category,
  pools,
  optionGroups,
  ticketTypes,
  ticket,
  onClose,
}: {
  organizationId: string;
  event: EventView;
  category: CategoryView;
  pools: PoolView[];
  optionGroups: OptionGroupView[];
  ticketTypes: BoardTicket[];
  ticket?: BoardTicket;
  onClose: () => void;
}) {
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
                label={kind === 'DONATION' ? 'Minimum amount (£)' : 'Price (£)'}
              />
            )}
            <QuotePreview kind={kind} price={price} feeMode={event.feeMode} />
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

          <FormSection title="When it's on sale">
            <DateTimeField
              control={control}
              name="salesStartsAt"
              label="Sales start"
              isRequired={false}
              description={`Leave blank to start when the event is published. Times are in ${event.timezone}.`}
            />
            <DateTimeField
              control={control}
              name="salesEndsAt"
              label="Sales end"
              isRequired={false}
              description="Leave blank to sell until the event ends."
            />
            <FormSelectField
              control={control}
              name="releaseAfterId"
              label="Release after"
              description="Goes on sale once the ticket you choose sells out or ends."
              options={[
                { value: NO_SELECTION, label: 'Not part of a release' },
                ...others.map(({ id, name }) => ({ value: id, label: name })),
              ]}
            />
            <FormSelectField
              control={control}
              name="visibility"
              label="Who can see it"
              options={TICKET_VISIBILITIES.map((value) => ({
                value,
                label: TICKET_VISIBILITY_LABELS[value],
              }))}
            />
          </FormSection>

          <FormSection title="How it's sold">
            <FormSwitch
              control={control}
              name="isAddOn"
              label="Only sold with another ticket"
              description="For parking, merchandise and other extras."
            />
            {isAddOn && (
              <>
                <FormMultiSelectField
                  control={control}
                  name="parentIds"
                  label="Offered with"
                  placeholder="Every entry ticket"
                  description="Choose none to offer it with every entry ticket."
                  options={parents.map(({ id, name }) => ({ value: id, label: name }))}
                />
                <FormTextField
                  control={control}
                  name="maxPerParent"
                  label="Limit per ticket"
                  isRequired={false}
                  description="For example, 1 for a free companion ticket. Leave blank for no limit."
                />
              </>
            )}
          </FormSection>

          <FormSection title="What buyers are asked">
            {optionGroups.length === 0 ? (
              <Paragraph size="sm" className="text-muted">
                No options yet. Add sizes, access needs and other questions on the{' '}
                <TextLink href={`/events/${event.slug}/options` as Route}>Options page</TextLink>.
              </Paragraph>
            ) : (
              <FormMultiSelectField
                control={control}
                name="optionGroupIds"
                label="Options"
                placeholder="Nothing extra"
                options={optionGroups.map((group) => ({
                  value: group.id,
                  label: group.name,
                  detail: describeOption(group),
                }))}
              />
            )}
          </FormSection>

          <Disclosure isExpanded={advancedOpen} onExpandedChange={setAdvancedOpen}>
            <Disclosure.Heading>
              <Disclosure.Trigger>
                Order limits, age and entry times
                <Disclosure.Indicator />
              </Disclosure.Trigger>
            </Disclosure.Heading>
            <Disclosure.Content>
              <Disclosure.Body className="flex flex-col gap-4 pt-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormTextField control={control} name="minPerOrder" label="Minimum per order" />
                  <FormTextField control={control} name="maxPerOrder" label="Maximum per order" />
                </div>
                <FormTextField
                  control={control}
                  name="minimumAge"
                  label="Minimum age"
                  isRequired={false}
                  description="Buyers confirm this at checkout, and the door can check it."
                />
                <DateTimeField
                  control={control}
                  name="validFrom"
                  label="Entry from"
                  isRequired={false}
                  description="For day passes. Leave blank to allow entry for the whole event."
                />
                <DateTimeField
                  control={control}
                  name="validUntil"
                  label="Entry until"
                  isRequired={false}
                />
              </Disclosure.Body>
            </Disclosure.Content>
          </Disclosure>
        </Form>
      </DrawerBody>
      <DrawerFooter className="flex-col items-stretch">
        {/* Beside the button, because a long form can scroll its top out of view. */}
        {formError && (
          <div role="alert">
            <FormError message={formError} />
          </div>
        )}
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
