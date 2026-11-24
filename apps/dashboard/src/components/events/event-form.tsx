'use client';

import { Calendar, CircleInfo, FloppyDisk, Picture, Receipt } from '@gravity-ui/icons';
import { Form } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { homeTimeZoneOf } from '@mela/contracts';
import type { CurrencyCode, EventView } from '@mela/contracts';
import { Problem, PendingButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, type ComponentProps, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { useResolver } from '../../lib/browser/use-resolver';
import { useUnsavedGuard } from '../../shared/forms/use-unsaved-guard';
import { PageTabPanel, PageTabs, TabList, useUrlTab, type UrlTab } from '../../shared/url-tabs';

import { EventDetailsFields, EventRulesFields, EventScheduleFields } from './event-form-fields';
import { TabCard } from './event-form-steps';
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

/** The form is a page, not a sheet: discarding only lets the link go on. */
const STAYS_OPEN = () => undefined;

export type EventFormProps = {
  organizationId: string;
  event?: EventView;
  /** What its prices are in: the event's own, or for a new one its organisation's (433). */
  currency: CurrencyCode;
  /** The organisation's own zone (decision 763): a new event starts on it, and it is listed first. */
  homeTimeZone?: string;
  canEdit?: boolean;
  /**
   * A panel has one column, `tabs` splits the form up for Settings, and `page` puts every group on
   * one two-column sheet. A new event has its own three steps (`new-event/new-event-form.tsx`).
   */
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
  const { control, handleSubmit, formState, reset, subscribe } = useForm<EventFormValues>({
    resolver: useResolver(resolver),
    // A new event starts on its organisation's clock (decision 597), not on London's.
    defaultValues: event ? toFormValues(event) : { ...EMPTY_VALUES, timezone: homeTimeZone },
    mode: 'onTouched',
  });
  const isDisabled = !canEdit;
  const refundPolicy = useWatch({ control, name: 'refundPolicy' });
  const feeMode = useWatch({ control, name: 'feeMode' });
  const { formError, save } = useEventSave({ organizationId, event, onSaved, reset });
  // A link away asks while there are changes; a save resets the form, so it stops asking.
  const guard = useUnsavedGuard(canEdit && formState.isDirty, STAYS_OPEN);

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
        <PageTabs
          selectedKey={tab}
          onSelectionChange={(key) => {
            selectTab(String(key));
          }}
        >
          <TabList label={t('settingsLabel')} tabs={tabs} />
          <PageTabPanel id="details">
            <TabCard footer={cardFooter} title={t('groups.details')}>
              {details}
            </TabCard>
          </PageTabPanel>
          <PageTabPanel id="schedule">
            <TabCard footer={cardFooter} title={t('groups.schedule')}>
              {schedule}
            </TabCard>
          </PageTabPanel>
          <PageTabPanel id="rules">
            <TabCard footer={cardFooter} title={t('groups.rules')}>
              {rules}
            </TabCard>
          </PageTabPanel>
          {/* Images save as each one is chosen, so that tab has nothing to submit. */}
          {images && <PageTabPanel id={NO_FORM_TAB}>{images}</PageTabPanel>}
        </PageTabs>
        {guard.dialog}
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
      {guard.dialog}
    </Form>
  );
}
