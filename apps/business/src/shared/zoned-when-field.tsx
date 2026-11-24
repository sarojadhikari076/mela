import { DateTimeField } from './date-time-field';

export type ZonedWhenFieldProps = {
  label: string;
  description?: string;
  /** An instant, or null for nothing chosen yet. */
  value: string | null;
  onChange: (value: string | null) => void;
  /** The zone it's read and chosen in: the event's, not the phone's. */
  timeZone: string;
  /** Leaving it empty means something, such as sales starting when the event is published. */
  canClear?: boolean;
  /** What an empty one says, such as "When it goes on sale"; "Not set" otherwise. */
  placeholder?: string;
  error?: string;
};

/**
 * A day and a time chosen in a given zone (decision 1023), as an event's start and its sales are:
 * the calendar and the time's wheel set to the event's clock, wherever the phone is (decision
 * 1080). One that may be empty offers to clear it again.
 */
export function ZonedWhenField(props: ZonedWhenFieldProps) {
  return <DateTimeField {...props} />;
}
