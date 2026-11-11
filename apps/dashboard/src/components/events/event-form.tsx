'use client';

import { Calendar, CircleInfo, FloppyDisk, Picture, Receipt } from '@gravity-ui/icons';
import { Form, Tabs } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import type { CurrencyCode, EventView } from '@mela/contracts';
import { Problem, PendingButton } from '@mela/ui';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { TabList, useUrlTab, type UrlTab } from '../../shared/url-tabs';

import { EventDetailsFields, EventRulesFields, EventScheduleFields } from './event-form-fields';
import { StepsForm, TabCard } from './event-form-steps';
import {
  EMPTY_VALUES,
  eventFormSchema,
  FIELD_TABS,
  firstProblem,
  NO_FORM_TAB,
  toFormValues,
  type EventFormValues,
} from './event-form-values';
import { useEventSave } from './use-event-save';

const TAB_ICON = 'size-4';

const SETTINGS_TABS: UrlTab[] = [
  { id: 'details', label: 'Details', icon: <CircleInfo aria-hidden className={TAB_ICON} /> },
  { id: 'schedule', label: 'Date and place', icon: <Calendar aria-hidden className={TAB_ICON} /> },
  { id: 'rules', label: 'Sales rules', icon: <Receipt aria-hidden className={TAB_ICON} /> },
  { id: 'images', label: 'Images', icon: <Picture aria-hidden className={TAB_ICON} /> },
];

export type EventFormProps = {
  organizationId: string;
  event?: EventView;
  /** What its prices are in: the event's own, or for a new one its organisation's (433). */
  currency: CurrencyCode;
  canEdit?: boolean;
  /**
   * A panel has one column, `tabs` splits the form up for Settings, and `steps` walks through
   * those same groups one at a time for a first-time create. `page` puts every group on one
   * two-column sheet.
   */
  layout?: 'page' | 'panel' | 'tabs' | 'steps';
  /** The Images tab, which saves each image as it's chosen. */
  images?: ReactNode;
  onSaved?: () => void;
  /** Called as they type, for anything showing the event before it's saved. */
  onValuesChange?: (values: EventFormValues) => void;
};

export function EventForm({
  organizationId,
  event,
  currency,
  canEdit = true,
  layout = 'page',
  images,
  onSaved,
  onValuesChange,
}: EventFormProps) {
  const tabs = images ? SETTINGS_TABS : SETTINGS_TABS.filter(({ id }) => id !== NO_FORM_TAB);
  const [tab, selectTab] = useUrlTab(tabs, 'details');
  const { control, handleSubmit, formState, reset, subscribe, trigger } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: event ? toFormValues(event) : EMPTY_VALUES,
    mode: 'onTouched',
  });
  const isDisabled = !canEdit;
  const refundPolicy = useWatch({ control, name: 'refundPolicy' });
  const feeMode = useWatch({ control, name: 'feeMode' });
  const { formError, save } = useEventSave({ organizationId, event, onSaved, reset });

  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ values }) => onValuesChange?.(values),
      }),
    [onValuesChange, subscribe],
  );

  const details = <EventDetailsFields control={control} isDisabled={isDisabled} />;
  const schedule = <EventScheduleFields control={control} isDisabled={isDisabled} />;
  const rules = (
    <EventRulesFields
      control={control}
      currency={currency}
      feeMode={feeMode}
      isDisabled={isDisabled}
      refundPolicy={refundPolicy}
    />
  );

  const problem = formError && <Problem message={formError} />;
  const saveLabel = event ? 'Save changes' : 'Create event';
  const saveButton = (className: string) => (
    <PendingButton
      icon={FloppyDisk}
      className={className}
      type="submit"
      isPending={formState.isSubmitting}
    >
      {saveLabel}
    </PendingButton>
  );

  const submit: ComponentProps<typeof Form>['onSubmit'] = (submitEvent) => {
    void handleSubmit(save, (errors) => {
      const field = firstProblem(errors);

      if (field) {
        selectTab(FIELD_TABS[field]);
      }
    })(submitEvent);
  };

  const GROUPS: Record<string, { title: string; body: ReactNode }> = {
    details: { title: 'What buyers read about your event.', body: details },
    schedule: {
      title: "When and where it happens. Times are in the event's timezone.",
      body: schedule,
    },
    rules: {
      title: 'Who can buy, what happens if plans change, and who pays our fee.',
      body: rules,
    },
  };

  if (layout === 'steps') {
    return (
      <StepsForm
        groups={GROUPS}
        problem={problem}
        saveButton={saveButton}
        selectTab={selectTab}
        submit={submit}
        tab={tab}
        tabs={tabs}
        trigger={trigger}
      />
    );
  }

  if (layout === 'tabs') {
    // Only the selected panel is mounted, so one footer is in the document at a time.
    const cardFooter = canEdit ? (
      <>
        {problem}
        {saveButton('w-full sm:w-auto sm:self-start')}
      </>
    ) : (
      problem
    );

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
            <TabCard footer={cardFooter} title="What buyers read about your event.">
              {details}
            </TabCard>
          </Tabs.Panel>
          <Tabs.Panel className="px-0 pt-4" id="schedule">
            <TabCard
              footer={cardFooter}
              title="When and where it happens. Times are in the event's timezone."
            >
              {schedule}
            </TabCard>
          </Tabs.Panel>
          <Tabs.Panel className="px-0 pt-4" id="rules">
            <TabCard
              footer={cardFooter}
              title="Who can buy, what happens if plans change, and who pays our fee."
            >
              {rules}
            </TabCard>
          </Tabs.Panel>
          {/* Images save as each one is chosen, so that tab has nothing to submit. */}
          {images && (
            <Tabs.Panel className="px-0 pt-4" id={NO_FORM_TAB}>
              {images}
            </Tabs.Panel>
          )}
        </Tabs>
      </Form>
    );
  }

  const isPanel = layout === 'panel';

  return (
    <Form
      className={isPanel ? 'flex flex-col gap-4' : 'grid gap-x-8 gap-y-4 lg:grid-cols-2'}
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
