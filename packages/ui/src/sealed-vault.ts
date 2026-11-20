import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';

const KEY_ID = 'device';

type Sealed = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };

type VaultDatabase = {
  keys: { key: string; value: CryptoKey };
  sealed: { key: string; value: Sealed };
} & DBSchema;

/** What a vault does: seal and open named values on this device, and leave nothing when wiped. */
export type SealedVault = {
  seal: (name: string, value: unknown) => Promise<void>;
  /** Null when there's nothing, or when it can't be read, which a new key would cause. */
  unseal: <Value>(name: string) => Promise<Value | null>;
  forget: (name: string) => Promise<void>;
  sealedNames: () => Promise<string[]>;
  /** Signing out leaves nothing: no values and no key. */
  wipe: () => Promise<void>;
};

/**
 * An IndexedDB database of values sealed under a key made on this device and marked
 * non-extractable, so page code can use it but never read it out. It keeps what it holds
 * unreadable to anyone copying the browser's files, though not to someone holding the unlocked
 * phone (doc 14, decision 952). The door app keeps its tickets and scans in one, and the family's
 * gift table its unsent gifts in another, each under its own name and key.
 */
export function sealedVault(name: string): SealedVault {
  let database: Promise<IDBPDatabase<VaultDatabase>> | null = null;
  let deviceKey: Promise<CryptoKey> | null = null;

  function open() {
    database ??= openDB<VaultDatabase>(name, 1, {
      upgrade(db) {
        db.createObjectStore('keys');
        db.createObjectStore('sealed');
      },
    });

    return database;
  }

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

  return {
    async seal(sealedName, value) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        await key(),
        new TextEncoder().encode(JSON.stringify(value)),
      );

      await (await open()).put('sealed', { iv, data }, sealedName);
    },

    async unseal<Value>(sealedName: string) {
      const sealed = await (await open()).get('sealed', sealedName);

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
    },

    async forget(sealedName) {
      await (await open()).delete('sealed', sealedName);
    },

    async sealedNames() {
      return (await open()).getAllKeys('sealed');
    },

    async wipe() {
      const db = await open();

      db.close();
      database = null;
      deviceKey = null;
      await deleteDB(name);
    },
  };
}
