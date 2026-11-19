'use client';

import { House, Layers, Ticket } from '@gravity-ui/icons';
import { Description, FieldError, Label, Radio, RadioGroup } from '@heroui/react';
import { ORGANIZATION_OFFERS, type OrganizationOffers } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import type { ComponentType, SVGProps } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

export type OffersFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: Path<Values>;
  /** The question, as setup asks it, or the setting's name, as Settings shows it. */
  label: string;
  description?: string;
  /**
   * Choices that can't be saved yet, each with why, said on the card in place of its line, so
   * nobody picks one only to be refused (decision 903).
   */
  unavailable?: Partial<Record<OrganizationOffers, string>>;
};

const ICONS: Record<OrganizationOffers, ComponentType<SVGProps<SVGSVGElement>>> = {
  TICKETS: Ticket,
  VENUE: House,
  BOTH: Layers,
};

/**
 * Tickets, a venue or both (decision 670), as three cards with a word and a line each, so a palace
 * manager on a phone sees which is theirs at a glance. Side by side once the group has 30rem,
 * stacked below.
 *
 * **It is spaced as every other field is** (decision 902): the label, 4px, the cards, 4px, then
 * the description, which the error replaces when there is one, as a text field's does.
 */
export function OffersField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
  unavailable = {},
}: OffersFieldProps<Values>) {
  const t = useTranslations('offers');

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <RadioGroup
          className="@container/offers gap-1"
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          validationBehavior="aria"
          value={typeof field.value === 'string' ? field.value : null}
          onChange={field.onChange}
        >
          <Label>{label}</Label>
          <div className="grid gap-2 @min-[30rem]/offers:grid-cols-3">
            {ORGANIZATION_OFFERS.map((offers) => {
              const Icon = ICONS[offers];
              const reason = unavailable[offers];

              return (
                <Radio
                  key={offers}
                  // Full strength, so the reason on a card that can't be chosen can still be read.
                  className="mt-0 data-[disabled=true]:opacity-100"
                  isDisabled={reason !== undefined}
                  value={offers}
                >
                  <Radio.Content className="group flex h-full w-full cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface px-3 py-3 transition-colors data-[disabled=true]:bg-transparent data-[focus-visible=true]:ring-2 data-[focus-visible=true]:ring-focus data-[hovered=true]:bg-surface-secondary data-[selected=true]:border-accent data-[selected=true]:bg-accent-soft @min-[30rem]/offers:flex-col @min-[30rem]/offers:items-start">
                    <Radio.Control className="sr-only">
                      <Radio.Indicator />
                    </Radio.Control>
                    <Icon
                      aria-hidden
                      className="size-5 shrink-0 text-muted group-data-[disabled=true]:opacity-60 group-data-[selected=true]:text-accent"
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium text-foreground group-data-[disabled=true]:text-muted">
                        {t(`options.${offers}`)}
                      </span>
                      <span className="text-xs text-muted">{reason ?? t(`hints.${offers}`)}</span>
                    </span>
                  </Radio.Content>
                </Radio>
              );
            })}
          </div>
          {fieldState.invalid ? (
            <FieldError>{fieldState.error?.message}</FieldError>
          ) : (
            description !== undefined && <Description>{description}</Description>
          )}
        </RadioGroup>
      )}
    />
  );
}
