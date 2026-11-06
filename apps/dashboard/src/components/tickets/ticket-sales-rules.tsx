'use client';

import { Paragraph } from '@heroui/react';
import {
  TICKET_VISIBILITIES,
  type EventView,
  type OptionGroupView,
  type TicketTypeView,
} from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import type { Route } from 'next';
import type { Control } from 'react-hook-form';

import { TICKET_VISIBILITY_LABELS } from '../../lib/labels/ticket-labels';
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
  return (
    <>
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
    </>
  );
}
