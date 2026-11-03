import {
  GUEST_IMPORT_MAX_ROWS,
  GUEST_MAX_QUANTITY,
  guestUpdateSchema,
  type GuestImportRow,
} from '@ticketpulse/contracts';

export type GuestTicket = { id: string; name: string };

/** Someone already on the list, to spot a second upload of the same people. */
export type ListedGuest = { firstName: string; lastName: string; email: string };

type Field = 'firstName' | 'lastName' | 'fullName' | 'email' | 'ticket' | 'quantity' | 'note';

/** Headers people actually write, compared with case, spaces and punctuation taken out. */
const HEADERS: Record<string, Field> = {
  firstname: 'firstName',
  first: 'firstName',
  forename: 'firstName',
  givenname: 'firstName',
  lastname: 'lastName',
  last: 'lastName',
  surname: 'lastName',
  familyname: 'lastName',
  name: 'fullName',
  fullname: 'fullName',
  guest: 'fullName',
  guestname: 'fullName',
  email: 'email',
  emailaddress: 'email',
  ticket: 'ticket',
  tickettype: 'ticket',
  quantity: 'quantity',
  qty: 'quantity',
  tickets: 'quantity',
  places: 'quantity',
  note: 'note',
  notes: 'note',
  comment: 'note',
  comments: 'note',
};

const TICKET_NAMES_SHOWN = 5;
/** What our own downloads escape with an apostrophe (decision 188). */
const FORMULA_START = /^[=+\-@\t\r]/;

const squash = (text: string) => text.toLowerCase().replace(/[^a-z]/g, '');

/** One person, whatever case or spacing the file used. An email wins over a name. */
export function guestKey({ firstName, lastName, email }: ListedGuest): string {
  return email.trim() !== ''
    ? `email:${email.trim().toLowerCase()}`
    : `name:${`${firstName} ${lastName}`.trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

/**
 * Our own downloads write `'=SUM` for a cell that starts like a formula (decision 188), so that
 * comes back as it was. A cell still starting with = or @ is refused by the schema.
 */
function unescape(value: string): string {
  const trimmed = value.trim();

  return trimmed.startsWith("'") && FORMULA_START.test(trimmed.slice(1))
    ? trimmed.slice(1)
    : trimmed;
}

function mapHeaders(header: readonly string[]): Map<Field, number> | string {
  const columns = new Map<Field, number>();

  header.forEach((title, index) => {
    const field = HEADERS[squash(title)];

    if (field && !columns.has(field)) {
      columns.set(field, index);
    }
  });

  if (!columns.has('firstName') && !columns.has('fullName')) {
    return 'The first line needs a First name or Name column. Download the template to see the columns.';
  }

  return columns;
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const [firstName = '', ...rest] = fullName.split(/\s+/);

  return { firstName, lastName: rest.join(' ') };
}

function readQuantity(raw: string, problems: string[]): number {
  if (raw === '') {
    return 1;
  }

  const quantity = Number(raw);

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > GUEST_MAX_QUANTITY) {
    problems.push(`Quantity must be a whole number from 1 to ${String(GUEST_MAX_QUANTITY)}`);
    return 1;
  }

  return quantity;
}

function readTicket(
  raw: string,
  tickets: readonly GuestTicket[],
  defaultTicketId: string | null,
  problems: string[],
): GuestTicket | null {
  if (raw === '') {
    const fallback = tickets.find(({ id }) => id === defaultTicketId) ?? null;

    if (!fallback) {
      problems.push('Choose a ticket for rows that leave Ticket empty');
    }

    return fallback;
  }

  const ticket = tickets.find(({ name }) => name.trim().toLowerCase() === raw.toLowerCase());

  if (!ticket) {
    const names = tickets.slice(0, TICKET_NAMES_SHOWN).map(({ name }) => name);

    problems.push(
      names.length === 0
        ? 'This event has no entry tickets for guests yet'
        : `No ticket called "${raw}". Use one of: ${names.join(', ')}`,
    );
  }

  return ticket ?? null;
}

/**
 * Turns a parsed file into rows to show and import. Errors come first, then duplicates of
 * someone already on the list or earlier in the file. The server runs this again on confirm,
 * so a preview is never trusted.
 */
export function readGuestRows(
  cells: readonly (readonly string[])[],
  tickets: readonly GuestTicket[],
  defaultTicketId: string | null,
  listed: readonly ListedGuest[],
): { rows: GuestImportRow[]; fileProblem: string | null } {
  const [header, ...body] = cells;

  if (!header) {
    return { rows: [], fileProblem: 'The file is empty' };
  }

  const columns = mapHeaders(header);

  if (typeof columns === 'string') {
    return { rows: [], fileProblem: columns };
  }

  const filled = body
    .map((cellsOfRow, index) => ({ cells: cellsOfRow, line: index + 2 }))
    .filter(({ cells: row }) => row.some((cell) => cell.trim() !== ''));

  if (filled.length === 0) {
    return { rows: [], fileProblem: 'The file has a header and no guests' };
  }

  if (filled.length > GUEST_IMPORT_MAX_ROWS) {
    return {
      rows: [],
      fileProblem: `Upload up to ${GUEST_IMPORT_MAX_ROWS.toLocaleString('en-GB')} guests at a time`,
    };
  }

  const seen = new Map(listed.map((guest) => [guestKey(guest), 0]));

  const rows = filled.map(({ cells: row, line }): GuestImportRow => {
    const cell = (field: Field) => {
      const index = columns.get(field);

      return index === undefined ? '' : unescape(row[index] ?? '');
    };
    const problems: string[] = [];
    const named = columns.has('firstName')
      ? { firstName: cell('firstName'), lastName: cell('lastName') }
      : splitName(cell('fullName'));
    const details = guestUpdateSchema.safeParse({
      ...named,
      email: cell('email'),
      note: cell('note'),
    });

    if (!details.success) {
      problems.push(...details.error.issues.map(({ message }) => message));
    }

    const quantity = readQuantity(cell('quantity'), problems);
    const ticket = readTicket(cell('ticket'), tickets, defaultTicketId, problems);
    const guest = details.success
      ? details.data
      : { ...named, email: cell('email').toLowerCase(), note: cell('note') };
    const key = guestKey(guest);
    const earlier = seen.get(key);
    const status = problems.length > 0 ? 'ERROR' : earlier === undefined ? 'READY' : 'DUPLICATE';

    if (status === 'DUPLICATE') {
      problems.push(
        earlier === 0 ? 'Already on the guest list' : `Also on line ${String(earlier)}`,
      );
    } else if (status === 'READY') {
      seen.set(key, line);
    }

    return {
      line,
      ...guest,
      ticketName: ticket?.name ?? cell('ticket'),
      ticketTypeId: ticket?.id ?? null,
      quantity,
      status,
      problems,
    };
  });

  return { rows, fileProblem: null };
}
