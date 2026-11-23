'use client';

import { Checkbox, Disclosure, Label, Paragraph } from '@heroui/react';
import type { TicketPlace } from '@mela/buyer-core';
import type { CheckoutDetails } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import type { Control, UseFormSetValue } from 'react-hook-form';

import { AttendeeFields } from './attendee-fields';
import { BILLING_FIELDS, BillingFields } from './billing-fields';

type OptionProps = {
  label: string;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
  /** What the option asks for, shown only while it is on. */
  children: ReactNode;
};

/** One choice that opens its own fields under it, aligned to the form's edge. */
function Option({ label, isSelected, onChange, children }: OptionProps) {
  return (
    <div className="flex flex-col gap-4">
      <Checkbox isSelected={isSelected} onChange={onChange}>
        <Checkbox.Content>
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>{label}</Label>
        </Checkbox.Content>
      </Checkbox>
      {isSelected && children}
    </div>
  );
}

/** What a place says before anyone has named it, so taking the option back out empties it. */
const UNNAMED = { name: '', email: '', sendTicket: false };

export type MoreOptionsProps = {
  control: Control<CheckoutDetails>;
  setValue: UseFormSetValue<CheckoutDetails>;
  places: TicketPlace[];
  /** A buyer who gave an address before comes back to it open. */
  hasAddress: boolean;
  isExpanded: boolean;
  onExpandedChange: (isExpanded: boolean) => void;
};

/**
 * The two things most buyers never need, behind one row (decision 861): naming someone else on a
 * ticket, and an address for an invoice. Each is a box that opens its fields, and taking it back
 * out empties them, so nothing half-typed is sent from a section the buyer closed.
 */
export function MoreOptions({
  control,
  setValue,
  places,
  hasAddress,
  isExpanded,
  onExpandedChange,
}: MoreOptionsProps) {
  const t = useTranslations('checkout.form');
  const [isForOthers, setIsForOthers] = useState(() =>
    places.some(({ attendee }) => attendee.name !== '' || attendee.email !== ''),
  );
  const [hasBilling, setHasBilling] = useState(hasAddress);

  return (
    <Disclosure isExpanded={isExpanded} onExpandedChange={onExpandedChange}>
      <Disclosure.Heading level={2}>
        <Disclosure.Trigger className="flex min-h-11 w-full items-center gap-2 border-y border-separator text-start font-medium">
          {t('moreOptions')}
          <Disclosure.Indicator className="text-muted" />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      {/* HeroUI pads the body itself; the options line up with the form instead. */}
      <Disclosure.Content className="[overflow-clip-margin:0.25rem] [&>[data-slot=disclosure-body]]:p-0">
        <Disclosure.Body className="flex flex-col gap-6 pt-4 pb-1">
          {places.length > 0 && (
            <Option
              isSelected={isForOthers}
              label={t('forSomeoneElse')}
              onChange={(isSelected) => {
                setIsForOthers(isSelected);

                if (!isSelected) {
                  places.forEach(({ attendee }, index) => {
                    setValue(`attendees.${index}`, { ...attendee, ...UNNAMED });
                  });
                }
              }}
            >
              <Paragraph size="sm" className="-mt-2 text-muted">
                {t('whoForHint')}
              </Paragraph>
              {places.map(({ label, attendee }, index) => (
                <AttendeeFields
                  key={`${attendee.checkoutItemId}:${String(attendee.position)}`}
                  control={control}
                  index={index}
                  label={label}
                />
              ))}
            </Option>
          )}
          <Option
            isSelected={hasBilling}
            label={t('addBilling')}
            onChange={(isSelected) => {
              setHasBilling(isSelected);

              if (!isSelected) {
                for (const field of BILLING_FIELDS) {
                  setValue(field, '', { shouldValidate: false });
                }
              }
            }}
          >
            <BillingFields control={control} />
          </Option>
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}
