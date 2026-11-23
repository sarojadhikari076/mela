import { proofNumber } from '@mela/buyer-core';
import { familySessionSchema, type FamilySession } from '@mela/contracts';
import { keptValues, openAccountDatabase } from '@mela/native/vault';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';

import { THIS_PHONE } from '../kept-orders';

/**
 * A family's proof of a mobile, as the family's code gave it (decision 923): the number it proves,
 * the token sent with every family request, and when it ends. It says only which number was
 * proved; the API decides on every request what that number may still open.
 */
export type FamilyProof = { phone: string; token: string; expiresAt: string };

const KEY = 'family-proofs';
const keptProofsSchema = z.array(familySessionSchema.extend({ phone: z.string() }));

let proofs: readonly FamilyProof[] = [];
const listeners = new Set<() => void>();

/** The phone's own database: proofs made without an account stay with the phone (decision 1041). */
function storage() {
  return keptValues(openAccountDatabase('mobile', THIS_PHONE));
}

function show(next: readonly FamilyProof[]): void {
  proofs = next;

  for (const listener of listeners) {
    listener();
  }

  void storage().setItem(KEY, JSON.stringify(next));
}

const isLive = ({ expiresAt }: FamilyProof, now = Date.now()) => Date.parse(expiresAt) > now;

/** Read once as the app opens; an ended proof, or anything unreadable, is let go. */
void storage()
  .getItem(KEY)
  .then((kept) => {
    const parsed = kept === null ? null : keptProofsSchema.safeParse(JSON.parse(kept));

    if (parsed?.success === true) {
      proofs = parsed.data.filter((proof) => isLive(proof));

      for (const listener of listeners) {
        listener();
      }
    }
  })
  .catch(() => undefined);

/** The proofs kept on this phone, read afresh, for the background where no screen has them. */
export async function readKeptProofs(): Promise<FamilyProof[]> {
  const kept = await storage().getItem(KEY);
  const parsed = kept === null ? null : keptProofsSchema.safeParse(JSON.parse(kept));

  return parsed?.success === true ? parsed.data.filter((proof) => isLive(proof)) : [];
}

/** The number a family's proof is for, in E.164, read from the proof itself. */
const phoneOfProof = (token: string) => `+${proofNumber(token)}`;

/**
 * A family code proved a number on this phone: kept for its seven days, so the next visit needs no
 * code, a newer proof for the same number taking the older one's place.
 */
export function keepFamilyProof(session: FamilySession): FamilyProof {
  const proof = { ...session, phone: phoneOfProof(session.token) };

  show([proof, ...proofs.filter(({ phone }) => phone !== proof.phone)]);

  return proof;
}

/** The API refused a proof, or its number signed out on this phone: it goes. */
export function forgetFamilyProof(phone: string): void {
  if (proofs.some((proof) => proof.phone === phone)) {
    show(proofs.filter((proof) => proof.phone !== phone));
  }
}

/** Every number proved on this phone goes: signing out of the family's pages here. */
export function forgetFamilyProofs(): void {
  show([]);
}

/** Signing out of every account deletes the phone's database (decision 994), and these with it. */
export function letGoOfFamilyProofs(): void {
  proofs = [];

  for (const listener of listeners) {
    listener();
  }
}

/** The proofs kept on this phone that haven't ended, newest first. */
export function useKeptFamilyProofs(): readonly FamilyProof[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    () => proofs,
  );
}
