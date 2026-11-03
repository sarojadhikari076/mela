import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';

const DATABASE = 'ticketpulse-door';
const KEY_ID = 'device';

type Sealed = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };

interface DoorDatabase extends DBSchema {
  keys: { key: string; value: CryptoKey };
  sealed: { key: string; value: Sealed };
}

let database: Promise<IDBPDatabase<DoorDatabase>> | null = null;
let deviceKey: Promise<CryptoKey> | null = null;

function open() {
  database ??= openDB<DoorDatabase>(DATABASE, 1, {
    upgrade(db) {
      db.createObjectStore('keys');
      db.createObjectStore('sealed');
    },
  });

  return database;
}

/**
 * Made on this device and marked non-extractable, so page code can use it but never read it out.
 * It keeps names and door codes unreadable to anyone copying the browser's files, though not to
 * someone holding the unlocked phone. See doc 14.
 */
function key(): Promise<CryptoKey> {
  deviceKey ??= (async () => {
    const db = await open();
    const existing = await db.get('keys', KEY_ID);

    if (existing) {
      return existing;
    }

    const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);

    await db.put('keys', made, KEY_ID);

    return made;
  })();

  return deviceKey;
}

export async function seal(name: string, value: unknown): Promise<void> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await key(),
    new TextEncoder().encode(JSON.stringify(value)),
  );

  await (await open()).put('sealed', { iv, data }, name);
}

/** Null when there's nothing, or when it can't be read, which a new key would cause. */
export async function unseal<Value>(name: string): Promise<Value | null> {
  const sealed = await (await open()).get('sealed', name);

  if (!sealed) {
    return null;
  }

  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: sealed.iv },
      await key(),
      sealed.data,
    );

    return JSON.parse(new TextDecoder().decode(plain)) as Value;
  } catch {
    return null;
  }
}

export async function forget(name: string): Promise<void> {
  await (await open()).delete('sealed', name);
}

export async function sealedNames(): Promise<string[]> {
  return (await open()).getAllKeys('sealed');
}

/** Signing out leaves nothing: no tickets, no queue and no key. */
export async function wipe(): Promise<void> {
  const db = await open();

  db.close();
  database = null;
  deviceKey = null;
  await deleteDB(DATABASE);
}
