import { NEPAL_TIME_ZONE } from '@mela/i18n';

import { DateTimeField } from './date-time-field';

type WhenFieldProps = {
  label: string;
  /** Under the field, such as "Nepal time". */
  description?: string;
  value: Date;
  onChange: (value: Date) => void;
  /** The first day that can be chosen, such as today for an appointment. */
  minDay?: string;
};

/**
 * A day and a time on Nepal's clock, wherever the phone is (decision 693), as a palace books a
 * visit: the calendar with each day's Bikram Sambat date and the time's wheel (decision 1080).
 */
export function WhenField({ label, description, value, onChange, minDay }: WhenFieldProps) {
  return (
    <DateTimeField
      description={description}
      label={label}
      minDay={minDay}
      onChange={(next) => {
        if (next !== null) {
          onChange(new Date(next));
        }
      }}
      timeZone={NEPAL_TIME_ZONE}
      value={value.toISOString()}
    />
  );
}
