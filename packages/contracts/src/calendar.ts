export type CalendarEvent = {
  /** Stable, so adding it twice updates the same entry. */
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string;
  description: string;
  url: string;
};

const LINE_LIMIT = 74;

/** 2027-07-02T15:00:00.000Z becomes 20270702T150000Z. */
const compact = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');

/** RFC 5545 keeps a few characters for its own syntax. */
const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** RFC 5545 folds long lines, with a space starting each continuation. */
function fold(line: string): string {
  const parts: string[] = [];

  for (let start = 0; start < line.length; start += LINE_LIMIT) {
    parts.push(line.slice(start, start + LINE_LIMIT));
  }

  return parts.join('\r\n ');
}

export function toIcs({ id, title, startsAt, endsAt, location, description, url }: CalendarEvent) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TicketPulse//Tickets//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${id}@ticketpulse`,
    `DTSTAMP:${compact(startsAt)}`,
    `DTSTART:${compact(startsAt)}`,
    `DTEND:${compact(endsAt)}`,
    `SUMMARY:${escapeText(title)}`,
    `LOCATION:${escapeText(location)}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .map(fold)
    .join('\r\n');
}

export function googleCalendarUrl({
  title,
  startsAt,
  endsAt,
  location,
  description,
}: CalendarEvent): string {
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${compact(startsAt)}/${compact(endsAt)}`,
    location,
    details: description,
  });

  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}
