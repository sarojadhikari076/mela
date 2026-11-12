'use client';

import { Description, Label, Paragraph, Switch } from '@heroui/react';
import { offersPhoneChannels, type CurrencyCode, type TicketChannel } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { messagePriceFor, money } from '@mela/pricing';
import { useTranslations } from 'next-intl';
import { Controller, type Control } from 'react-hook-form';

import type { EventFormValues } from './event-form-values';

export type TicketChannelsFieldProps = {
  control: Control<EventFormValues>;
  currency: CurrencyCode;
  isDisabled: boolean;
};

type ChannelSwitchProps = {
  label: string;
  description: string;
  isSelected: boolean;
  isDisabled: boolean;
  onChange: (isSelected: boolean) => void;
};

function ChannelSwitch({
  label,
  description,
  isSelected,
  isDisabled,
  onChange,
}: ChannelSwitchProps) {
  return (
    <Switch isDisabled={isDisabled} isSelected={isSelected} onChange={onChange}>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Label>{label}</Label>
      </Switch.Content>
      <Description>{description}</Description>
    </Switch>
  );
}

/**
 * How the event's tickets reach buyers (decision 447). Email is free. SMS costs the organiser a
 * message each, taken from what Mela pays out, so it is offered only on a rupee event, where Mela
 * collects the money, and says its price beside the switch.
 */
export function TicketChannelsField({ control, currency, isDisabled }: TicketChannelsFieldProps) {
  const t = useTranslations('eventForm.fields');
  const smsPrice = messagePriceFor(currency, 'SMS');
  const offersSms = offersPhoneChannels(currency) && smsPrice !== null;

  return (
    <Controller
      control={control}
      name="ticketChannels"
      render={({ field, fieldState }) => {
        const channels: TicketChannel[] = field.value;
        const toggle = (channel: TicketChannel) => (isOn: boolean) => {
          field.onChange(
            isOn ? [...channels, channel] : channels.filter((chosen) => chosen !== channel),
          );
        };

        return (
          <fieldset className="flex flex-col gap-3">
            <legend className="pb-1 text-sm font-medium">{t('sendTicketsBy')}</legend>
            <ChannelSwitch
              description={t('emailChannelHint')}
              isDisabled={isDisabled}
              isSelected={channels.includes('EMAIL')}
              label={t('emailChannel')}
              onChange={toggle('EMAIL')}
            />
            {offersSms && (
              <ChannelSwitch
                description={t('smsChannelHint', {
                  price: formatMoney(money(smsPrice, currency)),
                })}
                isDisabled={isDisabled}
                isSelected={channels.includes('SMS')}
                label={t('smsChannel')}
                onChange={toggle('SMS')}
              />
            )}
            {fieldState.error && (
              <Paragraph className="text-danger" role="alert" size="sm">
                {fieldState.error.message}
              </Paragraph>
            )}
          </fieldset>
        );
      }}
    />
  );
}
