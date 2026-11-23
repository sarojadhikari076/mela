import { Section } from '@mela/native/ui/section';
import { useController, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FormField } from '../../shared/form-parts';
import { ZonedWhenField } from '../../shared/zoned-when-field';

import type { TicketValues } from './ticket-values';

type LimitsPartProps = { control: Control<TicketValues>; timeZone: string };

/** Order limits, age, and the times the door lets it in, for a day pass. */
export function LimitsPart({ control, timeZone }: LimitsPartProps) {
  const t = useTranslations('ticketDrawer.advanced');
  const empty = useTranslations('eventSetup.whenEmpty');
  const from = useController({ control, name: 'validFrom' });
  const until = useController({ control, name: 'validUntil' });

  return (
    <Section title={t('heading')}>
      <View className="gap-5">
        <FormField control={control} kind="count" label={t('minPerOrder')} name="minPerOrder" />
        <FormField control={control} kind="count" label={t('maxPerOrder')} name="maxPerOrder" />
        <FormField
          control={control}
          description={t('minimumAgeHint')}
          kind="count"
          label={t('minimumAge')}
          name="minimumAge"
        />
        <ZonedWhenField
          canClear
          description={t('entryFromHint')}
          label={t('entryFrom')}
          onChange={from.field.onChange}
          placeholder={empty('entryFrom')}
          timeZone={timeZone}
          value={from.field.value}
        />
        <ZonedWhenField
          canClear
          error={until.fieldState.error?.message}
          label={t('entryUntil')}
          onChange={until.field.onChange}
          placeholder={empty('entryUntil')}
          timeZone={timeZone}
          value={until.field.value}
        />
      </View>
    </Section>
  );
}
