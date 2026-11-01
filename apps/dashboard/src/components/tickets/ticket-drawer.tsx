'use client';

import {
  Button,
  Checkbox,
  CheckboxGroup,
  Description,
  Disclosure,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  FieldError,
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
import { ticketTypesControllerCreate, ticketTypesControllerUpdate } from '@ticketpulse/api-client';
import {
  DEFAULT_MAX_PER_ORDER,
  MAX_MINIMUM_AGE,
  MAX_PER_ORDER,
  MAX_POOL_CAPACITY,
  MAX_PRICE_MINOR,
  MIN_PAID_PRICE_MINOR,
  TICKET_ITEM_TYPES,
  TICKET_KINDS,
  TICKET_VISIBILITIES,
  type CategoryView,
  type EventView,
  type OptionGroupView,
  type PoolView,
  type TicketKind,
  type TicketTypeInput,
} from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import {
  formatAmount,
  money,
  parseAmount,
  quoteTicket,
  STANDARD_FEE_SCHEDULE,
} from '@ticketpulse/pricing';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser-api';
import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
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
import { FormSelectField, NO_SELECTION } from '../form-select-field';
import { FormSwitch } from '../form-switch';
import { FormTextField } from '../form-text-field';
import { ImagePicker } from '../image-picker';
import { SideDrawer } from '../side-drawer';

const CURRENCY = 'GBP';
const FORM_ID = 'ticket-form';
const UNREACHABLE = "We couldn't reach the server. Your changes haven't been saved.";
const CONFLICT = 'Someone else changed this ticket. Close this and open it again.';
const CAPACITY_TOO_LOW = "You can't go below the number already sold or held.";

const display = (amountMinor: number) => formatMoney(money(amountMinor, CURRENCY));

const isWholeNumber = (value: string) => /^\d+$/.test(value.trim());

const ticketFormSchema = z
  .object({
    categoryId: z.uuid(),
    name: z.string().trim().min(1, 'Enter a name'),
    description: z.string().trim(),
    itemType: z.enum(TICKET_ITEM_TYPES),
    isAddOn: z.boolean(),
    visibility: z.enum(TICKET_VISIBILITIES),
    kind: z.enum(TICKET_KINDS),
    price: z.string(),
    ownCapacity: z.string(),
    poolIds: z.array(z.string()),
    salesStartsAt: z.string(),
    salesEndsAt: z.string(),
    validFrom: z.string(),
    validUntil: z.string(),
    releaseAfterId: z.string(),
    minPerOrder: z.string(),
    maxPerOrder: z.string(),
    maxPerParent: z.string(),
    minimumAge: z.string(),
    parentIds: z.array(z.string()),
    optionGroupIds: z.array(z.string()),
    imageId: z.string().nullable(),
  })
  .superRefine((values, context) => {
    const problem = (path: string, message: string) => {
      context.addIssue({ code: 'custom', path: [path], message });
    };

    if (values.kind !== 'FREE') {
      const amount = parseAmount(values.price);

      if (amount === null) {
        problem('price', 'Enter an amount, like 12.50');
      } else if (amount > MAX_PRICE_MINOR) {
        problem('price', `Use ${display(MAX_PRICE_MINOR)} or less`);
      } else if (values.kind === 'PAID' && amount < MIN_PAID_PRICE_MINOR) {
        problem('price', `Charge at least ${display(MIN_PAID_PRICE_MINOR)}`);
      }
    }

    if (values.ownCapacity.trim() === '' && values.poolIds.length === 0) {
      problem('ownCapacity', 'Say how many are available, or choose shared capacity below');
    } else if (values.ownCapacity.trim() !== '' && !isWholeNumber(values.ownCapacity)) {
      problem('ownCapacity', 'Enter a whole number');
    } else if (Number(values.ownCapacity) > MAX_POOL_CAPACITY) {
      problem('ownCapacity', `Use ${MAX_POOL_CAPACITY.toLocaleString('en-GB')} or fewer`);
    }

    if (values.salesStartsAt && values.salesEndsAt && values.salesEndsAt <= values.salesStartsAt) {
      problem('salesEndsAt', 'End sales after they start');
    }

    if (values.validFrom && values.validUntil && values.validUntil <= values.validFrom) {
      problem('validUntil', 'End entry after it starts');
    }

    const min = Number(values.minPerOrder);
    const max = Number(values.maxPerOrder);

    if (!isWholeNumber(values.minPerOrder) || min < 1 || min > MAX_PER_ORDER) {
      problem('minPerOrder', `Use a number from 1 to ${String(MAX_PER_ORDER)}`);
    }

    if (!isWholeNumber(values.maxPerOrder) || max < 1 || max > MAX_PER_ORDER) {
      problem('maxPerOrder', `Use a number from 1 to ${String(MAX_PER_ORDER)}`);
    } else if (max < min) {
      problem('maxPerOrder', 'Allow at least the minimum');
    }

    if (
      values.isAddOn &&
      values.maxPerParent.trim() !== '' &&
      (!isWholeNumber(values.maxPerParent) || Number(values.maxPerParent) < 1)
    ) {
      problem('maxPerParent', 'Use a whole number, or leave this blank');
    }

    if (
      values.minimumAge.trim() !== '' &&
      (!isWholeNumber(values.minimumAge) ||
        Number(values.minimumAge) < 1 ||
        Number(values.minimumAge) > MAX_MINIMUM_AGE)
    ) {
      problem('minimumAge', 'Enter an age, or leave this blank');
    }
  });

type TicketFormValues = z.infer<typeof ticketFormSchema>;

const optionalNumber = (value: string) => (value.trim() === '' ? null : Number(value));

function toInput(values: TicketFormValues, timezone: string): TicketTypeInput {
  const instant = (wallClock: string) =>
    wallClock ? wallClockToInstant(wallClock, timezone) : null;

  return {
    categoryId: values.categoryId,
    name: values.name,
    description: values.description,
    itemType: values.itemType,
    saleMode: values.isAddOn ? 'ADD_ON' : 'STANDALONE',
    visibility: values.visibility,
    kind: values.kind,
    priceMinor: values.kind === 'FREE' ? 0 : (parseAmount(values.price) ?? 0),
    currency: CURRENCY,
    ownCapacity: optionalNumber(values.ownCapacity),
    poolIds: values.poolIds,
    salesStartsAt: instant(values.salesStartsAt),
    salesEndsAt: instant(values.salesEndsAt),
    validFrom: instant(values.validFrom),
    validUntil: instant(values.validUntil),
    releaseAfterId: values.releaseAfterId === NO_SELECTION ? null : values.releaseAfterId,
    minPerOrder: Number(values.minPerOrder),
    maxPerOrder: Number(values.maxPerOrder),
    maxPerParent: values.isAddOn ? optionalNumber(values.maxPerParent) : null,
    minimumAge: optionalNumber(values.minimumAge),
    parentIds: values.isAddOn ? values.parentIds : [],
    optionGroupIds: values.optionGroupIds,
    imageId: values.imageId,
  };
}

function toFormValues(
  ticket: BoardTicket | undefined,
  categoryId: string,
  timezone: string,
): TicketFormValues {
  const wallClock = (instant: string | null | undefined) =>
    instant ? instantToWallClock(instant, timezone) : '';

  return {
    categoryId: ticket?.categoryId ?? categoryId,
    name: ticket?.name ?? '',
    description: ticket?.description ?? '',
    itemType: ticket?.itemType ?? 'ADMISSION',
    isAddOn: ticket?.saleMode === 'ADD_ON',
    visibility: ticket?.visibility ?? 'PUBLIC',
    kind: ticket?.kind ?? 'PAID',
    price: ticket ? formatAmount(ticket.price.amountMinor) : '',
    ownCapacity: ticket?.ownCapacity === null ? '' : String(ticket?.ownCapacity ?? ''),
    poolIds: ticket?.poolIds ?? [],
    salesStartsAt: wallClock(ticket?.salesStartsAt),
    salesEndsAt: wallClock(ticket?.salesEndsAt),
    validFrom: wallClock(ticket?.validFrom),
    validUntil: wallClock(ticket?.validUntil),
    releaseAfterId: ticket?.releaseAfterId ?? NO_SELECTION,
    minPerOrder: String(ticket?.minPerOrder ?? 1),
    maxPerOrder: String(ticket?.maxPerOrder ?? DEFAULT_MAX_PER_ORDER),
    maxPerParent: String(ticket?.maxPerParent ?? ''),
    minimumAge: String(ticket?.minimumAge ?? ''),
    parentIds: ticket?.parentIds ?? [],
    optionGroupIds: ticket?.optionGroupIds ?? [],
    imageId: ticket?.imageId ?? null,
  };
}

/** An estimate as they type. The API works out the figures that are saved. */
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

  const others = ticketTypes.filter(({ id }) => id !== ticket?.id);
  const parents = others.filter(({ saleMode }) => saleMode === 'STANDALONE');

  async function save(values: TicketFormValues) {
    setFormError(null);

    const body = toInput(values, event.timezone);
    const path = { orgId: organizationId, eventId: event.id };

    try {
      const { data, error, response } = ticket
        ? await ticketTypesControllerUpdate({
            client: browserApi,
            path: { ...path, ticketTypeId: ticket.id },
            headers: { 'If-Match': String(ticket.version) },
            body,
          })
        : await ticketTypesControllerCreate({ client: browserApi, path, body });

      if ((error as { code?: string } | undefined)?.code === 'POOL_CAPACITY_TOO_LOW') {
        setError('ownCapacity', { message: CAPACITY_TOO_LOW });
        return;
      }

      if (response?.status === 409) {
        setFormError(CONFLICT);
        return;
      }

      if (!data) {
        setFormError((error as { title?: string } | undefined)?.title ?? UNREACHABLE);
        return;
      }

      toast.success(ticket ? 'Ticket saved' : 'Ticket added');
      onClose();
      router.refresh();
    } catch {
      setFormError(UNREACHABLE);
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
            <FormTextField control={control} name="name" label="Name" variant="secondary" />
            <FormTextField
              control={control}
              multiline
              name="description"
              label="Description"
              variant="secondary"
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
                  variant="secondary"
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
                variant="secondary"
              />
            )}
            <QuotePreview kind={kind} price={price} feeMode={event.feeMode} />
          </FormSection>

          <FormSection title="How many are available">
            <FormTextField
              control={control}
              name="ownCapacity"
              label="Quantity"
              variant="secondary"
              isRequired={false}
              description="The most you'll sell of this. Leave blank if shared capacity is the only limit."
            />
            {pools.length > 0 && (
              <Controller
                control={control}
                name="poolIds"
                render={({ field, fieldState }) => (
                  <CheckboxGroup
                    isInvalid={fieldState.invalid}
                    name={field.name}
                    validationBehavior="aria"
                    value={field.value}
                    variant="secondary"
                    onChange={field.onChange}
                  >
                    <Label>Also counts towards</Label>
                    <Description>Each sale uses one place in every pool you tick.</Description>
                    {pools.map(({ id, name }) => (
                      <Checkbox key={id} value={id}>
                        <Checkbox.Content>
                          <Checkbox.Control>
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                          {name}
                        </Checkbox.Content>
                      </Checkbox>
                    ))}
                    <FieldError>{fieldState.error?.message}</FieldError>
                  </CheckboxGroup>
                )}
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
                <Controller
                  control={control}
                  name="parentIds"
                  render={({ field }) => (
                    <CheckboxGroup
                      name={field.name}
                      value={field.value}
                      variant="secondary"
                      onChange={field.onChange}
                    >
                      <Label>Offered with</Label>
                      <Description>Tick none to offer it with every entry ticket.</Description>
                      {parents.map(({ id, name }) => (
                        <Checkbox key={id} value={id}>
                          <Checkbox.Content>
                            <Checkbox.Control>
                              <Checkbox.Indicator />
                            </Checkbox.Control>
                            {name}
                          </Checkbox.Content>
                        </Checkbox>
                      ))}
                    </CheckboxGroup>
                  )}
                />
                <FormTextField
                  control={control}
                  name="maxPerParent"
                  label="Limit per ticket"
                  variant="secondary"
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
                <NextLink className="underline" href={`/events/${event.id}/options` as Route}>
                  Options page
                </NextLink>
                .
              </Paragraph>
            ) : (
              <Controller
                control={control}
                name="optionGroupIds"
                render={({ field }) => (
                  <CheckboxGroup
                    aria-label="What buyers are asked"
                    name={field.name}
                    value={field.value}
                    variant="secondary"
                    onChange={field.onChange}
                  >
                    {optionGroups.map((group) => (
                      <Checkbox
                        key={group.id}
                        className="rounded-2xl border border-separator p-3 data-[selected=true]:border-accent"
                        value={group.id}
                      >
                        <Checkbox.Content>
                          <Checkbox.Control>
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                          <div className="flex min-w-0 flex-col">
                            <span className="text-sm font-medium">{group.name}</span>
                            <span className="text-xs text-muted">{describeOption(group)}</span>
                          </div>
                        </Checkbox.Content>
                      </Checkbox>
                    ))}
                  </CheckboxGroup>
                )}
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
                  <FormTextField
                    control={control}
                    name="minPerOrder"
                    label="Minimum per order"
                    variant="secondary"
                  />
                  <FormTextField
                    control={control}
                    name="maxPerOrder"
                    label="Maximum per order"
                    variant="secondary"
                  />
                </div>
                <FormTextField
                  control={control}
                  name="minimumAge"
                  label="Minimum age"
                  variant="secondary"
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
              {isPending && <Spinner color="current" size="sm" />}
              {ticket ? 'Save changes' : 'Add ticket'}
            </>
          )}
        </Button>
      </DrawerFooter>
    </SideDrawer>
  );
}
