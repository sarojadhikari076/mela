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

/** RFC 5545 asks for lines of at most 75 octets, line break excluded. */
const LINE_OCTETS = 75;

/** 2027-07-02T15:00:00.000Z becomes 20270702T150000Z. */
const compact = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');

/** RFC 5545 keeps a few characters for its own syntax. */
const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** What one code point costs in UTF-8. */
function octetsOf(codePoint: number): number {
  if (codePoint < 0x80) {
    return 1;
  }

  if (codePoint < 0x800) {
    return 2;
  }

  return codePoint < 0x10000 ? 3 : 4;
}

/**
 * RFC 5545 folds a long line with a line break and one space, and counts octets, not characters:
 * a calendar reads each line as UTF-8. Folding is by code point, so a character is never cut in
 * two, which a UTF-16 cut made of an emoji's surrogate pair and a later `encodeURIComponent` threw
 * on. The space that starts a continuation counts towards its 75.
 */
function fold(line: string): string {
  const parts: string[] = [];
  let part = '';
  let used = 0;

  for (const character of line) {
    const cost = octetsOf(character.codePointAt(0) ?? 0);
    const room = parts.length === 0 ? LINE_OCTETS : LINE_OCTETS - 1;

    if (used + cost > room) {
      parts.push(part);
      part = '';
      used = 0;
    }

    part += character;
    used += cost;
  }

  parts.push(part);

  return parts.join('\r\n ');
}

/** `madeAt` is when this file is written, which is what `DTSTAMP` means, and not when the event starts. */
export function toIcs(
  { id, title, startsAt, endsAt, location, description, url }: CalendarEvent,
  madeAt: Date = new Date(),
) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mela//Tickets//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${id}@mela`,
    `DTSTAMP:${compact(madeAt.toISOString())}`,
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
