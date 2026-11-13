'use client';

import { Paragraph } from '@heroui/react';
import {
  TICKET_VISIBILITIES,
  type EventView,
  type OptionGroupView,
  type TicketTypeView,
} from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';

import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormSection } from '../../shared/forms/form-section';
import { FormSelectField, NO_SELECTION } from '../../shared/forms/form-select-field';
import { FormSwitch } from '../../shared/forms/form-switch';
import { TextLink } from '../../shared/text-link';

import type { TicketFormValues } from './ticket-form';
import { describeOption } from './ticket-options';

export type TicketSalesRulesProps = {
  control: Control<TicketFormValues>;
  event: EventView;
  /** An add-on is only offered alongside something else, so it has no sale window of its own. */
  isAddOn: boolean;
  optionGroups: OptionGroupView[];
  /** The event's other tickets, for "release after". */
  others: TicketTypeView[];
  /** The entry tickets an add-on can be offered with. */
  parents: TicketTypeView[];
};

type AskedOptionsProps = Pick<TicketSalesRulesProps, 'control' | 'event' | 'optionGroups'>;

/** The questions a buyer answers when they take this ticket, from the event's own options. */
function AskedOptions({ control, event, optionGroups }: AskedOptionsProps) {
  const t = useTranslations('ticketDrawer.rules');
  const labels = useTranslations('ticketLabels');

  return (
    <FormSection title={t('asked')}>
      {optionGroups.length === 0 ? (
        <Paragraph size="sm" className="text-muted">
          {t.rich('noOptions', {
            link: (words) => (
              <TextLink href={`/events/${event.slug}/options` as Route}>{words}</TextLink>
            ),
          })}
        </Paragraph>
      ) : (
        <FormMultiSelectField
          control={control}
          name="optionGroupIds"
          label={t('options')}
          placeholder={t('nothingExtra')}
          options={optionGroups.map((group) => ({
            value: group.id,
            label: group.name,
            detail: describeOption(group, labels),
          }))}
        />
      )}
    </FormSection>
  );
}

/**
 * When a ticket is on sale, who can see it, whether it is only sold alongside another, and what
 * buyers are asked when they take it. These are the rules rather than the thing itself, which is
 * why they are separate from the drawer's first three sections.
 */
export function TicketSalesRules({
  control,
  event,
  isAddOn,
  optionGroups,
  others,
  parents,
}: TicketSalesRulesProps) {
  const t = useTranslations('ticketDrawer.rules');
  const labels = useTranslations('ticketLabels');
  return (
    <>
      <FormSection title={t('onSale')}>
        <DateTimeField
          control={control}
          name="salesStartsAt"
          label={t('salesStart')}
          isRequired={false}
          description={t('salesStartHint', { timezone: event.timezone })}
        />
        <DateTimeField
          control={control}
          name="salesEndsAt"
          label={t('salesEnd')}
          isRequired={false}
          description={t('salesEndHint')}
        />
        <FormSelectField
          control={control}
          name="releaseAfterId"
          label={t('releaseAfter')}
          description={t('releaseHint')}
          options={[
            { value: NO_SELECTION, label: t('noRelease') },
            ...others.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />
        <FormSelectField
          control={control}
          name="visibility"
          label={t('visibility')}
          options={TICKET_VISIBILITIES.map((value) => ({
            value,
            label: labels(`visibility.${value}`),
          }))}
        />
      </FormSection>

      <FormSection title={t('howSold')}>
        <FormSwitch
          control={control}
          name="isAddOn"
          label={t('addOn')}
          description={t('addOnHint')}
        />
        {isAddOn && (
          <>
            <FormMultiSelectField
              control={control}
              name="parentIds"
              label={t('offeredWith')}
              placeholder={t('everyEntry')}
              description={t('offeredHint')}
              options={parents.map(({ id, name }) => ({ value: id, label: name }))}
            />
            <FormTextField
              control={control}
              name="maxPerParent"
              label={t('limitPerTicket')}
              isRequired={false}
              description={t('limitHint')}
            />
          </>
        )}
      </FormSection>

      <AskedOptions control={control} event={event} optionGroups={optionGroups} />
    </>
  );
}
