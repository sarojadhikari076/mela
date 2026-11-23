import { waitingCount, type TableBook } from '@mela/buyer-core';
import { BOOKING_OCCASIONS, GIFT_METHODS } from '@mela/contracts';
import { accountsWithDatabases, openAccountDatabase } from '@mela/native/vault';
import { z } from 'zod';

import { THIS_PHONE } from './kept-orders';

/**
 * The gift table's books on this phone (decision 952's rules, B5's decision 1045): one row a
 * function in the phone's own encrypted database, which holds what a family proved with no
 * account, whatever account is signed in. A gift is written here before anything is sent, and a
 * write that fails throws, so the table never says "kept" of a gift it didn't keep.
 */

const tableBookSchema = z.object({
  bookingId: z.string(),
  writer: z.string(),
  function: z.object({
    familyName: z.string(),
    venueName: z.string(),
    date: z.string().nullable(),
    occasion: z.enum(BOOKING_OCCASIONS),
  }),
  reachedAt: z.string(),
  entries: z.array(
    z.object({
      key: z.string(),
      giver: z.string(),
      method: z.enum(GIFT_METHODS),
      amountMinor: z.number().nullable(),
      note: z.string().nullable(),
      writtenAt: z.string(),
      isSent: z.boolean(),
      strike: z.enum(['WAITING', 'DONE', 'REFUSED']).nullable(),
    }),
  ),
});

const database = () => openAccountDatabase('mobile', THIS_PHONE);

/** A row as it's kept, read back as a book, or null for one this build can't read. */
function bookOf(row: { book: string } | null): TableBook | null {
  const parsed = row === null ? null : tableBookSchema.safeParse(JSON.parse(row.book));

  return parsed?.success === true ? parsed.data : null;
}

/** A function's book on this phone, or null when nothing was written here. */
export async function loadTable(bookingId: string): Promise<TableBook | null> {
  return bookOf(
    await database().getFirstAsync<{ book: string }>(
      'SELECT book FROM gift_table WHERE booking_id = ?',
      bookingId,
    ),
  );
}

/** Keeps the book, or deletes it with `null`; throws if the phone couldn't keep it. */
export async function saveTable(bookingId: string, book: TableBook | null): Promise<void> {
  await (book
    ? database().runAsync(
        'INSERT INTO gift_table (booking_id, book, updated_at) VALUES (?, ?, ?) ON CONFLICT(booking_id) DO UPDATE SET book = excluded.book, updated_at = excluded.updated_at',
        bookingId,
        JSON.stringify(book),
        new Date().toISOString(),
      )
    : database().runAsync('DELETE FROM gift_table WHERE booking_id = ?', bookingId));
}

/** Every book on this phone with gifts or strikes Mela hasn't got, for sending from anywhere. */
export async function waitingTables(): Promise<TableBook[]> {
  if (!accountsWithDatabases('mobile').includes(THIS_PHONE)) {
    return [];
  }

  const rows = await database().getAllAsync<{ book: string }>('SELECT book FROM gift_table');

  return rows.flatMap((row) => {
    const book = bookOf(row);

    return book !== null && waitingCount(book) > 0 ? [book] : [];
  });
}

/**
 * How many gifts written here haven't reached Mela. Signing out of every account deletes the
 * phone's database with them, so Account asks first, as the door does with unsent scans.
 */
export async function unsentGifts(): Promise<number> {
  try {
    return (await waitingTables()).reduce((count, book) => count + waitingCount(book), 0);
  } catch {
    return 0;
  }
}

/** Functions whose gift table is on screen: its own loop sends them, the background leaves them. */
const onScreen = new Set<string>();

/** Marks a table as open on screen until the returned function is called. */
export function holdTableOnScreen(bookingId: string): () => void {
  onScreen.add(bookingId);

  return () => {
    onScreen.delete(bookingId);
  };
}

export const isTableOnScreen = (bookingId: string) => onScreen.has(bookingId);
