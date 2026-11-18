'use client';

import { Calendar, CircleInfo, FloppyDisk, Picture, Receipt } from '@gravity-ui/icons';
import { Form, Tabs } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { homeTimeZoneOf } from '@mela/contracts';
import type { CurrencyCode, EventView } from '@mela/contracts';
import { Problem, PendingButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, type ComponentProps, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { useResolver } from '../../lib/browser/use-resolver';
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

type FormWords = ReturnType<typeof useTranslations<'eventForm'>>;

function settingsTabs(t: FormWords): UrlTab[] {
  return [
    {
      id: 'details',
      label: t('tabs.details'),
      icon: <CircleInfo aria-hidden className={TAB_ICON} />,
    },
    {
      id: 'schedule',
      label: t('tabs.schedule'),
      icon: <Calendar aria-hidden className={TAB_ICON} />,
    },
    { id: 'rules', label: t('tabs.rules'), icon: <Receipt aria-hidden className={TAB_ICON} /> },
    { id: 'images', label: t('tabs.images'), icon: <Picture aria-hidden className={TAB_ICON} /> },
  ];
}

export type EventFormProps = {
  organizationId: string;
  event?: EventView;
  /** What its prices are in: the event's own, or for a new one its organisation's (433). */
  currency: CurrencyCode;
  /** The organisation's own zone (decision 763): a new event starts on it, and it is listed first. */
  homeTimeZone?: string;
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
  homeTimeZone = homeTimeZoneOf(currency),
  canEdit = true,
  layout = 'page',
  images,
  onSaved,
  onValuesChange,
}: EventFormProps) {
  const t = useTranslations('eventForm');
  const errors = useTranslations('eventForm.errors');
  const allTabs = settingsTabs(t);
  const tabs = images ? allTabs : allTabs.filter(({ id }) => id !== NO_FORM_TAB);
  const [tab, selectTab] = useUrlTab(tabs, 'details');
  const resolver = useMemo(() => zodResolver(eventFormSchema(errors)), [errors]);
  const { control, handleSubmit, formState, reset, subscribe, trigger } = useForm<EventFormValues>({
    resolver: useResolver(resolver),
    // A new event starts on its organisation's clock (decision 597), not on London's.
    defaultValues: event ? toFormValues(event) : { ...EMPTY_VALUES, timezone: homeTimeZone },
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

  const details = (
    <EventDetailsFields control={control} isDisabled={isDisabled} organizationId={organizationId} />
  );
  const schedule = (
    <EventScheduleFields
      control={control}
      homeTimeZone={homeTimeZone}
      isDisabled={isDisabled}
      organizationId={organizationId}
    />
  );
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
  const saveLabel = event ? t('saveChanges') : t('create');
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
    details: { title: t('groups.details'), body: details },
    schedule: { title: t('groups.schedule'), body: schedule },
    rules: { title: t('groups.rules'), body: rules },
  };

  if (layout === 'steps') {
    return (
      <StepsForm
        groups={GROUPS}
        label={t('createLabel')}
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
          <TabList label={t('settingsLabel')} tabs={tabs} />
          <Tabs.Panel className="px-0 pt-4" id="details">
            <TabCard footer={cardFooter} title={t('groups.details')}>
              {details}
            </TabCard>
          </Tabs.Panel>
          <Tabs.Panel className="px-0 pt-4" id="schedule">
            <TabCard footer={cardFooter} title={t('groups.schedule')}>
              {schedule}
            </TabCard>
          </Tabs.Panel>
          <Tabs.Panel className="px-0 pt-4" id="rules">
            <TabCard footer={cardFooter} title={t('groups.rules')}>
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
