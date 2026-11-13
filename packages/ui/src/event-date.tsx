import type { EventDate } from '@mela/i18n';

export type EventDateTextProps = {
  date: EventDate;
  /**
   * `inline` for a row, a card or a caption: the one date, with Nepal's on hover. `stacked` where
   * the date is what the reader came for, such as an event's page or a ticket: Nepal's date on a
   * quieter line of its own.
   */
  layout?: 'inline' | 'stacked';
  className?: string;
};

/**
 * An event's date, and Nepal's date for it where there is one (decision 603). Never both on one
 * line: that is forty characters before the venue, and it wrapped every list it was in. A screen
 * reader is told both either way.
 */
export function EventDateText({ date, layout = 'inline', className }: EventDateTextProps) {
  const { text, also } = date;

  if (also === null) {
    return <span className={className}>{text}</span>;
  }

  if (layout === 'stacked') {
    return (
      <span className={`flex flex-col ${className ?? ''}`}>
        <span>{text}</span>
        <span className="text-[0.85em] font-normal text-muted">{also}</span>
      </span>
    );
  }

  return (
    <span className={className} title={also}>
      {text}
      <span className="sr-only">, {also}</span>
    </span>
  );
}
