'use client';

import { Calendar, CircleInfo, FloppyDisk, Picture, Receipt } from '@gravity-ui/icons';
import { Button, Card, Form, Paragraph, Spinner, Tabs, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, eventsControllerCreate, eventsControllerUpdate } from '@ticketpulse/api-client';
import {
  DEFAULT_TIMEZONE,
  EVENT_SUMMARY_MAX_LENGTH,
  EVENT_TYPES,
  eventDetailsSchema,
  FEE_MODES,
  REFUND_POLICIES,
  type EventInput,
  type EventView,
} from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import { money, quoteTicket, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import { FormTextField, Problem } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { instantToWallClock, wallClockToInstant } from '../../lib/event-times';
import {
  EVENT_TYPE_LABELS,
  FEE_MODE_LABELS,
  REFUND_POLICY_LABELS,
} from '../../lib/labels/event-status';
import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormSelectField, NO_SELECTION } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';
import { TimezoneField } from '../../shared/forms/timezone-field';
import { TabList, useUrlTab, type UrlTab } from '../../shared/url-tabs';

const CONFLICT = 'Someone else changed this event. Reload the page to see their changes.';

/** The API's rules, with times as the organiser typed them, before the timezone applies. */
const eventFormSchema = eventDetailsSchema
  .extend({
    startsAt: z.string().min(1, 'Choose when the event starts'),
    endsAt: z.string().min(1, 'Choose when the event ends'),
    // Without their defaults, so the form's values and the schema's output are one type.
    eventType: z.enum(EVENT_TYPES),
    summary: z
      .string()
      .trim()
      .max(EVENT_SUMMARY_MAX_LENGTH, `Use ${String(EVENT_SUMMARY_MAX_LENGTH)} characters or fewer`),
    minimumAge: z
      .string()
      .regex(/^([1-9][0-9]?)?$/, 'Enter an age from 1 to 99, or leave it empty'),
    refundPolicy: z.string(),
    refundPolicyDetails: z.string().trim(),
    feeMode: z.enum(FEE_MODES),
    isListed: z.boolean(),
  })
  .refine(
    ({ refundPolicy, refundPolicyDetails }) =>
      refundPolicy !== 'CUSTOM' || refundPolicyDetails.length > 0,
    { path: ['refundPolicyDetails'], message: 'Describe your refund policy' },
  )
  .refine(({ startsAt, endsAt }) => !startsAt || !endsAt || endsAt > startsAt, {
    path: ['endsAt'],
    message: 'End the event after it starts',
  });

export type EventFormValues = z.infer<typeof eventFormSchema>;

export function toFormValues(event: EventView): EventFormValues {
  const { name, eventType, summary, description, venueName, venueAddress, city, timezone } = event;

  return {
    name,
    eventType,
    summary,
    description,
    venueName,
    venueAddress,
    city,
    timezone,
    minimumAge: event.minimumAge === null ? '' : String(event.minimumAge),
    refundPolicy: event.refundPolicy ?? NO_SELECTION,
    refundPolicyDetails: event.refundPolicyDetails,
    feeMode: event.feeMode,
    isListed: event.isListed,
    startsAt: instantToWallClock(event.startsAt, timezone),
    endsAt: instantToWallClock(event.endsAt, timezone),
  };
}

function toInput(values: EventFormValues): EventInput {
  const refundPolicy = REFUND_POLICIES.find((policy) => policy === values.refundPolicy) ?? null;

  return {
    ...values,
    minimumAge: values.minimumAge === '' ? null : Number(values.minimumAge),
    refundPolicy,
    refundPolicyDetails: refundPolicy === 'CUSTOM' ? values.refundPolicyDetails : '',
    startsAt: wallClockToInstant(values.startsAt, values.timezone),
    endsAt: wallClockToInstant(values.endsAt, values.timezone),
  };
}

const EVENT_TYPE_OPTIONS = EVENT_TYPES.map((value) => ({
  value,
  label: EVENT_TYPE_LABELS[value],
}));

const REFUND_OPTIONS = [
  { value: NO_SELECTION, label: 'Choose a policy' },
  ...REFUND_POLICIES.map((value) => ({ value, label: REFUND_POLICY_LABELS[value] })),
];

const FEE_OPTIONS = FEE_MODES.map((value) => ({ value, label: FEE_MODE_LABELS[value] }));

const EXAMPLE_PRICE_MINOR = 2000;
const CURRENCY = 'GBP';

/** Worked out by the same code as the real prices, so the example can't drift from them. */
function feeExample(feeMode: EventFormValues['feeMode']): string {
  const display = (amountMinor: number) => formatMoney(money(amountMinor, CURRENCY));
  const { buyerPaysMinor, organiserReceivesMinor } = quoteTicket(
    EXAMPLE_PRICE_MINOR,
    feeMode,
    STANDARD_FEE_SCHEDULE,
  );

  return `On a ${display(EXAMPLE_PRICE_MINOR)} ticket, buyers pay ${display(buyerPaysMinor)} and you receive ${display(organiserReceivesMinor)}, before Stripe's processing fee. A change only affects future sales.`;
}

const EMPTY_VALUES: EventFormValues = {
  name: '',
  eventType: 'OTHER',
  summary: '',
  description: '',
  venueName: '',
  venueAddress: '',
  city: '',
  timezone: DEFAULT_TIMEZONE,
  minimumAge: '',
  refundPolicy: NO_SELECTION,
  refundPolicyDetails: '',
  feeMode: 'PASS_ON',
  isListed: false,
  startsAt: '',
  endsAt: '',
};

const TAB_ICON = 'size-4';

const SETTINGS_TABS: UrlTab[] = [
  { id: 'details', label: 'Details', icon: <CircleInfo aria-hidden className={TAB_ICON} /> },
  { id: 'schedule', label: 'Date and place', icon: <Calendar aria-hidden className={TAB_ICON} /> },
  { id: 'rules', label: 'Sales rules', icon: <Receipt aria-hidden className={TAB_ICON} /> },
  { id: 'images', label: 'Images', icon: <Picture aria-hidden className={TAB_ICON} /> },
];

const NO_FORM_TAB = 'images';

/** A failed save opens the first tab with a problem, because the others are out of sight. */
const FIELD_TABS: Record<keyof EventFormValues, string> = {
  name: 'details',
  eventType: 'details',
  summary: 'details',
  description: 'details',
  startsAt: 'schedule',
  endsAt: 'schedule',
  timezone: 'schedule',
  venueName: 'schedule',
  venueAddress: 'schedule',
  city: 'schedule',
  minimumAge: 'rules',
  refundPolicy: 'rules',
  refundPolicyDetails: 'rules',
  feeMode: 'rules',
  isListed: 'rules',
};

function firstProblem(errors: FieldErrors<EventFormValues>): keyof EventFormValues | undefined {
  return (Object.keys(FIELD_TABS) as (keyof EventFormValues)[]).find((field) => field in errors);
}

export type TabCardProps = { title: string; children: ReactNode };

/** One tab's fields, on a card, at a width that's comfortable to read. */
function TabCard({ title, children }: TabCardProps) {
  return (
    <Card className="gap-5 p-5">
      <Paragraph size="sm" className="text-muted">
        {title}
      </Paragraph>
      <div className="flex max-w-3xl flex-col gap-4">{children}</div>
    </Card>
  );
}

export type EventFormProps = {
  organizationId: string;
  event?: EventView;
  canEdit?: boolean;
  /** A page has two columns, a panel has one, and tabs split the form up for Settings. */
  layout?: 'page' | 'panel' | 'tabs';
  /** The Images tab, which saves each image as it's chosen. */
  images?: ReactNode;
  onSaved?: () => void;
  /** Called as they type, for anything showing the event before it's saved. */
  onValuesChange?: (values: EventFormValues) => void;
};

export function EventForm({
  organizationId,
  event,
  canEdit = true,
  layout = 'page',
  images,
  onSaved,
  onValuesChange,
}: EventFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [version, setVersion] = useState(event?.version);
  const tabs = images ? SETTINGS_TABS : SETTINGS_TABS.filter(({ id }) => id !== NO_FORM_TAB);
  const [tab, selectTab] = useUrlTab(tabs, 'details');
  const { control, handleSubmit, formState, reset, subscribe } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: event ? toFormValues(event) : EMPTY_VALUES,
    mode: 'onTouched',
  });
  const isDisabled = !canEdit;
  const refundPolicy = useWatch({ control, name: 'refundPolicy' });
  const feeMode = useWatch({ control, name: 'feeMode' });

  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ values }) => onValuesChange?.(values),
      }),
    [onValuesChange, subscribe],
  );

  async function create(input: EventInput) {
    const result = await attempt(() =>
      eventsControllerCreate({
        client: browserApi,
        path: { orgId: organizationId },
        body: input,
      }),
    );

    if (!result.ok || !result.data) {
      setFormError(result.ok ? null : result.message);
      return;
    }

    onSaved?.();
    // The list behind the drawer and the sidebar both need to know about it.
    router.push(`/events/${result.data.slug}`);
    router.refresh();
  }

  async function update(eventId: string, input: EventInput) {
    const result = await attempt(() =>
      eventsControllerUpdate({
        client: browserApi,
        path: { orgId: organizationId, eventId },
        headers: { 'If-Match': String(version) },
        body: input,
      }),
    );

    if (!result.ok || !result.data) {
      setFormError(
        !result.ok && result.status === 409 ? CONFLICT : result.ok ? null : result.message,
      );
      return;
    }

    setVersion(result.data.version);
    reset(toFormValues(result.data));
    toast.success('Event saved');
    onSaved?.();
    router.refresh();
  }

  async function save(values: EventFormValues) {
    setFormError(null);
    await (event ? update(event.id, toInput(values)) : create(toInput(values)));
  }

  const details = (
    <>
      <FormTextField control={control} name="name" label="Event name" isDisabled={isDisabled} />
      <FormSelectField
        control={control}
        name="eventType"
        label="Type of event"
        options={EVENT_TYPE_OPTIONS}
        isDisabled={isDisabled}
      />
      <FormTextField
        control={control}
        name="summary"
        label="Summary"
        description="One line for listings and search results."
        isDisabled={isDisabled}
        isRequired={false}
      />
      <FormTextField
        multiline
        control={control}
        name="description"
        label="Description"
        isDisabled={isDisabled}
        isRequired={false}
      />
    </>
  );

  const schedule = (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <DateTimeField control={control} name="startsAt" label="Starts" isDisabled={isDisabled} />
        <DateTimeField control={control} name="endsAt" label="Ends" isDisabled={isDisabled} />
      </div>
      <TimezoneField control={control} name="timezone" isDisabled={isDisabled} />
      <FormTextField control={control} name="venueName" label="Venue" isDisabled={isDisabled} />
      <FormTextField
        control={control}
        name="venueAddress"
        label="Address"
        autoComplete="street-address"
        isDisabled={isDisabled}
      />
      <FormTextField
        control={control}
        name="city"
        label="City"
        autoComplete="address-level2"
        isDisabled={isDisabled}
      />
    </>
  );

  const rules = (
    <>
      <FormTextField
        control={control}
        name="minimumAge"
        label="Minimum age"
        description="Leave empty for all ages."
        isDisabled={isDisabled}
        isRequired={false}
      />
      <FormSelectField
        control={control}
        name="refundPolicy"
        label="Refund policy"
        description="Buyers see this before they pay. You must refund everyone if you cancel."
        options={REFUND_OPTIONS}
        isDisabled={isDisabled}
      />
      {refundPolicy === 'CUSTOM' && (
        <FormTextField
          multiline
          control={control}
          name="refundPolicyDetails"
          label="Your refund policy"
          isDisabled={isDisabled}
        />
      )}
      <FormSelectField
        control={control}
        name="feeMode"
        label="TicketPulse fee"
        description={feeExample(feeMode)}
        options={FEE_OPTIONS}
        isDisabled={isDisabled}
      />
      <FormSwitch
        control={control}
        description="Off by default. Your event's own link always works, whether it's listed or not. Turning this on asks TicketPulse to list it; we check each one first."
        isDisabled={isDisabled}
        label="List this event on TicketPulse"
        name="isListed"
      />
    </>
  );

  const problem = formError && <Problem message={formError} />;
  const saveLabel = event ? 'Save changes' : 'Create event';
  const saveButton = (className: string) => (
    <Button className={className} type="submit" isPending={formState.isSubmitting}>
      {({ isPending }) => (
        <>
          {isPending ? <Spinner color="current" size="sm" /> : <FloppyDisk aria-hidden />}
          {saveLabel}
        </>
      )}
    </Button>
  );

  const submit: ComponentProps<typeof Form>['onSubmit'] = (submitEvent) => {
    void handleSubmit(save, (errors) => {
      const field = firstProblem(errors);

      if (field) {
        selectTab(FIELD_TABS[field]);
      }
    })(submitEvent);
  };

  if (layout === 'tabs') {
    return (
      <Form className="flex flex-col gap-4" validationBehavior="aria" onSubmit={submit}>
        <Tabs
          className="w-full"
          selectedKey={tab}
          onSelectionChange={(key) => {
            selectTab(String(key));
          }}
        >
          <TabList label="Event settings" tabs={tabs} />
          <Tabs.Panel className="px-0 pt-4" id="details">
            <TabCard title="What buyers read about your event.">{details}</TabCard>
          </Tabs.Panel>
          <Tabs.Panel className="px-0 pt-4" id="schedule">
            <TabCard title="When and where it happens. Times are in the event's timezone.">
              {schedule}
            </TabCard>
          </Tabs.Panel>
          <Tabs.Panel className="px-0 pt-4" id="rules">
            <TabCard title="Who can buy, what happens if plans change, and who pays our fee.">
              {rules}
            </TabCard>
          </Tabs.Panel>
          {images && (
            <Tabs.Panel className="px-0 pt-4" id={NO_FORM_TAB}>
              {images}
            </Tabs.Panel>
          )}
        </Tabs>
        {problem}
        {canEdit && tab !== NO_FORM_TAB && saveButton('self-start')}
      </Form>
    );
  }

  const isPanel = layout === 'panel';

  return (
    <Form
      className={isPanel ? 'flex flex-col gap-4 p-1' : 'grid gap-x-8 gap-y-4 lg:grid-cols-2'}
      validationBehavior="aria"
      onSubmit={submit}
    >
      {problem && <div className="lg:col-span-2">{problem}</div>}
      <div className="flex flex-col gap-4">{details}</div>
      <div className="flex flex-col gap-4">
        {schedule}
        {rules}
      </div>
      {canEdit && saveButton(isPanel ? 'w-full' : 'justify-self-start lg:col-span-2')}
    </Form>
  );
}
