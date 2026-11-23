import type { TicketPlace } from '@mela/buyer-core';
import { Text } from '@mela/native/text';
import { FormField } from '@mela/native/ui/form-field';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Button, Checkbox, Switch } from 'heroui-native';
import { useState } from 'react';
import { useController } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { FormProps } from './checkout-fields';

type AttendeesProps = FormProps & { places: readonly TicketPlace[] };

/**
 * Who each ticket is for (decision 1039): folded away, as most buyers' tickets are their own. A
 * ticket can be emailed to whoever it's for, which needs their address.
 */
export function AttendeeFields({ control, places }: AttendeesProps) {
  const t = useTranslations('checkout');
  const [isOpen, setIsOpen] = useState(false);

  if (places.length === 0) {
    return null;
  }

  return (
    <Section title={t('whoFor')}>
      {isOpen ? (
        <View className="gap-5">
          {places.map((place, index) => (
            <View
              className="gap-3"
              key={`${place.attendee.checkoutItemId}-${String(place.attendee.position)}`}
            >
              <Text className="text-sm font-semibold text-muted">{place.label}</Text>
              <FormField
                control={control}
                kind="familyName"
                label={t('theirName')}
                name={`attendees.${index}.name`}
              />
              <FormField
                control={control}
                kind="theirEmail"
                label={t('theirEmail')}
                name={`attendees.${index}.email`}
              />
              <SendTicket control={control} index={index} />
            </View>
          ))}
        </View>
      ) : (
        <Button
          onPress={() => {
            setIsOpen(true);
          }}
          variant="secondary"
        >
          {t('nameTickets')}
        </Button>
      )}
    </Section>
  );
}

type SendTicketProps = FormProps & { index: number };

function SendTicket({ control, index }: SendTicketProps) {
  const t = useTranslations('checkout');
  const send = useController({ control, name: `attendees.${index}.sendTicket` });

  return (
    <View className="flex-row items-center gap-3">
      <Checkbox
        accessibilityLabel={t('emailThem')}
        isSelected={send.field.value}
        onSelectedChange={send.field.onChange}
      />
      <Text className="flex-1 text-sm text-foreground">{t('emailThem')}</Text>
    </View>
  );
}

/**
 * An address for the invoice (decision 599): asked only of a buyer who wants one, and whole or
 * not at all. A UK postcode is checked; many Nepali buyers don't know theirs (decision 450).
 */
export function AddressFields({ control }: FormProps) {
  const t = useTranslations('checkout');
  const has = useController({ control, name: 'hasAddress' });

  return (
    <Section title={t('invoice')}>
      <View className="gap-4">
        <ListCard look="inset">
          <ListRow
            trailing={
              <Switch
                accessibilityLabel={t('addAddress')}
                isSelected={has.field.value}
                onSelectedChange={has.field.onChange}
              />
            }
            subtitle={t('invoiceHint')}
            title={t('addAddress')}
          />
        </ListCard>
        {has.field.value && (
          <View className="gap-4">
            <FormField control={control} kind="street" label={t('line1')} name="addressLine1" />
            <FormField control={control} kind="street2" label={t('line2')} name="addressLine2" />
            <View className="flex-row gap-3">
              <View className="flex-1">
                <FormField control={control} kind="town" label={t('town')} name="city" />
              </View>
              <View className="flex-1">
                <FormField
                  control={control}
                  kind="postcode"
                  label={t('postcode')}
                  name="postcode"
                />
              </View>
            </View>
          </View>
        )}
      </View>
    </Section>
  );
}

/** The age limit, confirmed by the buyer for everyone on the order (doc 07). */
type AgeConfirmProps = FormProps & { age: number };

export function AgeConfirm({ control, age }: AgeConfirmProps) {
  const t = useTranslations('checkout');
  const confirmed = useController({ control, name: 'ageConfirmed' });

  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-3">
        <Checkbox
          accessibilityLabel={t('ageConfirm', { age })}
          isSelected={confirmed.field.value}
          onSelectedChange={confirmed.field.onChange}
        />
        <Text className="flex-1 text-base text-foreground">{t('ageConfirm', { age })}</Text>
      </View>
      {confirmed.fieldState.error !== undefined && (
        <Text className="text-sm text-danger">{t('errors.age')}</Text>
      )}
    </View>
  );
}
