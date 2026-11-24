import type { NativeApp } from '@mela/contracts';
import { getRandomBytes } from 'expo-crypto';
import { Directory } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import {
  defaultDatabaseDirectory,
  deleteDatabaseSync,
  openDatabaseSync,
  type SQLiteDatabase,
} from 'expo-sqlite';

/*
 * One encrypted database per signed-in person (doc 23's Offline, decision 994). SQLite is built
 * with SQLCipher; each database's key is 256 random bits, kept in the Keychain or Keystore for
 * this device only and readable after the phone's first unlock, so background work can open it.
 * It holds the cached answers to the API (M1); for each event the door has opened, its list
 * and the scans it hasn't sent (M3, decision 1005); and in Mela, each function's gift table, the
 * gifts written on the phone and whether Mela has them yet (B5, decision 1045).
 */

const KEY_ACCESS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** Each step brings the schema from the version before it; `PRAGMA user_version` counts them. */
const MIGRATIONS = [
  'CREATE TABLE kept (name TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
  // One row an event: `@mela/door-core`'s state, its manifest and unsent scans, as JSON (1005).
  'CREATE TABLE door (event_id TEXT PRIMARY KEY NOT NULL, state TEXT NOT NULL, updated_at TEXT NOT NULL)',
  // Whose event it is, so scans can be sent from the background, where no screen says (1007).
  "ALTER TABLE door ADD COLUMN organization_id TEXT NOT NULL DEFAULT ''",
  // Mela's gift table: one row a function, its book of gifts written on this phone, as JSON (1045).
  'CREATE TABLE gift_table (booking_id TEXT PRIMARY KEY NOT NULL, book TEXT NOT NULL, updated_at TEXT NOT NULL)',
] as const;

const HEX_KEY = /^[0-9a-f]{64}$/;

const open = new Map<string, SQLiteDatabase>();

const fileOf = (app: NativeApp, userId: string) => `mela-${app}-${userId}.db`;
const keyOf = (app: NativeApp, userId: string) => `mela-${app}_db-key-${userId}`;

/** A new key, written over any the account had, before a database is made with it. */
function newKeyFor(app: NativeApp, userId: string): string {
  const made = Array.from(getRandomBytes(32), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );

  SecureStore.setItem(keyOf(app, userId), made, KEY_ACCESS);

  return made;
}

/** The account's key, made the first time its database opens. */
function keyFor(app: NativeApp, userId: string): string {
  const kept = SecureStore.getItem(keyOf(app, userId), KEY_ACCESS);

  return kept !== null && HEX_KEY.test(kept) ? kept : newKeyFor(app, userId);
}

function migrate(database: SQLiteDatabase): void {
  const version = database.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const from = version?.user_version ?? 0;

  if (from > MIGRATIONS.length) {
    throw new Error('This database is from a newer version of the app');
  }

  database.withTransactionSync(() => {
    for (const step of MIGRATIONS.slice(from)) {
      database.execSync(step);
    }

    database.execSync(`PRAGMA user_version = ${String(MIGRATIONS.length)}`);
  });
}

function openKeyed(app: NativeApp, userId: string, key: string): SQLiteDatabase {
  const database = openDatabaseSync(fileOf(app, userId));

  try {
    // A raw key, checked to be hex above, so SQLCipher skips its key derivation. PRAGMA takes no
    // bound parameters, which is why the format is checked rather than escaped.
    database.execSync(`PRAGMA key = "x'${key}'"`);
    migrate(database);
  } catch (error) {
    // Closed before anything else is tried, as an open handle keeps the file from being deleted.
    try {
      database.closeSync();
    } catch {
      // Already closed.
    }

    throw error;
  }

  return database;
}

/** SQLCipher's answer for a file its key doesn't open: what a lost key, and only that, looks like. */
const isNotOpenedByItsKey = (error: unknown) =>
  error instanceof Error && /file is not a database|SQLITE_NOTADB/i.test(error.message);

/**
 * The signed-in person's database, opened once and kept open. A file its key no longer opens, as
 * after a lost key, starts afresh: cached answers come back from the API, but a door's unsent
 * scans can't, which doc 20 records. Any other failure, such as the keychain answering nothing
 * before the phone's first unlock, is thrown rather than taken for a lost key (decision 1063), so a
 * passing problem never deletes the scans.
 */
export function openAccountDatabase(app: NativeApp, userId: string): SQLiteDatabase {
  const name = fileOf(app, userId);
  const already = open.get(name);

  if (already) {
    return already;
  }

  let database: SQLiteDatabase;

  try {
    database = openKeyed(app, userId, keyFor(app, userId));
  } catch (error) {
    if (!isNotOpenedByItsKey(error)) {
      throw error;
    }

    // The file goes and a new key is written in its place before the new file is made with it
    // (decision 1080): deleting the old key in the background, as signing out does, would land
    // after the new file was made and lose it again at the next launch.
    deleteDatabaseSync(name);
    database = openKeyed(app, userId, newKeyFor(app, userId));
  }

  open.set(name, database);

  return database;
}

/** Signing out of an account deletes its database and its key (doc 23). */
export function deleteAccountDatabase(app: NativeApp, userId: string): void {
  const name = fileOf(app, userId);

  try {
    open.get(name)?.closeSync();
  } catch {
    // Already closed.
  }

  open.delete(name);

  try {
    deleteDatabaseSync(name);
  } catch {
    // There was none.
  }

  void SecureStore.deleteItemAsync(keyOf(app, userId), KEY_ACCESS).catch(() => undefined);
}

/** Every account with a database on this phone, read from the files themselves. */
export function accountsWithDatabases(app: NativeApp): string[] {
  const prefix = `mela-${app}-`;

  try {
    return new Directory(defaultDatabaseDirectory as string)
      .list()
      .map(({ name }) => name)
      .filter((name) => name.startsWith(prefix) && name.endsWith('.db'))
      .map((name) => name.slice(prefix.length, -'.db'.length));
  } catch {
    return [];
  }
}

/** Signing out of every account deletes every database, as a phone handed on should hold none. */
export function deleteEveryAccountDatabase(app: NativeApp): void {
  for (const userId of accountsWithDatabases(app)) {
    deleteAccountDatabase(app, userId);
  }
}

/** What TanStack Query's persister keeps its cache in: one value by name, in the database. */
export type KeptValues = {
  getItem: (name: string) => Promise<string | null>;
  setItem: (name: string, value: string) => Promise<void>;
  removeItem: (name: string) => Promise<void>;
};

/**
 * Values kept in an account's database. A database closed underneath, as when its account signs
 * out while a write is on its way, keeps nothing and says nothing: there's nobody left to keep it for.
 */
export function keptValues(database: SQLiteDatabase): KeptValues {
  return {
    getItem: async (name) => {
      try {
        const row = await database.getFirstAsync<{ value: string }>(
          'SELECT value FROM kept WHERE name = ?',
          name,
        );

        return row?.value ?? null;
      } catch {
        return null;
      }
    },
    setItem: async (name, value) => {
      try {
        await database.runAsync(
          'INSERT INTO kept (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value',
          name,
          value,
        );
      } catch {
        // Closed: see above.
      }
    },
    removeItem: async (name) => {
      try {
        await database.runAsync('DELETE FROM kept WHERE name = ?', name);
      } catch {
        // Closed: see above.
      }
    },
  };
}
