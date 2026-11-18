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
};

const ICONS: Record<OrganizationOffers, ComponentType<SVGProps<SVGSVGElement>>> = {
  TICKETS: Ticket,
  VENUE: House,
  BOTH: Layers,
};

/**
 * Tickets, a venue or both (decision 670), as three cards with a word and a line each, so a palace
 * manager on a phone sees which is theirs at a glance. Side by side from `sm`, stacked below.
 */
export function OffersField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
}: OffersFieldProps<Values>) {
  const t = useTranslations('offers');

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <RadioGroup
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          validationBehavior="aria"
          value={typeof field.value === 'string' ? field.value : null}
          onChange={field.onChange}
        >
          <Label>{label}</Label>
          {description && <Description>{description}</Description>}
          <div className="grid gap-2 sm:grid-cols-3">
            {ORGANIZATION_OFFERS.map((offers) => {
              const Icon = ICONS[offers];

              return (
                <Radio key={offers} className="mt-0" value={offers}>
                  <Radio.Content className="group flex h-full w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface px-3 py-3 transition-colors data-[focus-visible=true]:ring-2 data-[focus-visible=true]:ring-focus data-[hovered=true]:bg-surface-secondary data-[selected=true]:border-accent data-[selected=true]:bg-accent-soft sm:flex-col sm:items-start">
                    <Radio.Control className="sr-only">
                      <Radio.Indicator />
                    </Radio.Control>
                    <Icon
                      aria-hidden
                      className="size-5 shrink-0 text-muted group-data-[selected=true]:text-accent"
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium text-foreground">
                        {t(`options.${offers}`)}
                      </span>
                      <span className="text-xs text-muted">{t(`hints.${offers}`)}</span>
                    </span>
                  </Radio.Content>
                </Radio>
              );
            })}
          </div>
          <FieldError>{fieldState.error?.message}</FieldError>
        </RadioGroup>
      )}
    />
  );
}
