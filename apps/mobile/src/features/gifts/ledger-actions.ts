import {
  attempt,
  giftsControllerApply,
  giftsControllerErase,
  type Attempt,
} from '@mela/api-client';
import type { GiftFields } from '@mela/buyer-core';
import type { GiftEntry, GiftOp } from '@mela/contracts';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { familyHeaders, familyKeys } from '../../shared/family/family-api';
import type { FamilyProof } from '../../shared/family/kept-proofs';
import { useProblemWords } from '../../shared/problem-words';
import { api } from '../../shared/session';

type LedgerArgs = { proof: FamilyProof; bookingId: string };

/** Sends ops on the ledger's behalf, as the gift table does, keyed so a retry writes nothing twice. */
export const applyGiftOps = ({ proof, bookingId }: LedgerArgs, ops: GiftOp[]) =>
  attempt(() =>
    giftsControllerApply({
      client: api,
      path: { bookingId },
      headers: familyHeaders(proof.token),
      body: { ops },
    }),
  );

/** A correction is a strike and a new entry, so the book shows both (decision 953). */
export const correctionOps = (entry: GiftEntry, fields: GiftFields): GiftOp[] => [
  { op: 'STRIKE', key: entry.key },
  { op: 'WRITE', key: randomUUID(), ...fields, writtenAt: new Date().toISOString() },
];

/**
 * What the ledger's reader does to it: strike an entry, correct one in a sheet, and for the host
 * delete the whole book after offering a copy first (decision 957). Each change reads it again.
 */
export function useLedgerActions(args: LedgerArgs, onDownload: () => void) {
  const t = useTranslations('gifts');
  const words = useTranslations('common');
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const problemWords = useProblemWords();

  const settle = async (result: Attempt<unknown>, said: string) => {
    if (!result.ok) {
      toast.show({ variant: 'danger', label: problemWords(result) });
      return;
    }

    toast.show({ variant: 'success', label: said });
    await queryClient.invalidateQueries({
      queryKey: familyKeys.ledger(args.proof.phone, args.bookingId),
    });
  };

  return {
    openEntry: (entry: GiftEntry) => {
      showMenu({
        title: entry.giver,
        cancel: words('cancel'),
        actions: [
          {
            label: t('ledger.correct'),
            onPress: () => {
              router.push({
                pathname: '/function/[id]/correct',
                params: { id: args.bookingId, key: entry.key },
              });
            },
          },
          {
            label: t('table.strike'),
            isDestructive: true,
            onPress: () => {
              confirm({
                title: t('table.strikeAsk', { giver: entry.giver }),
                yes: t('table.strikeYes'),
                no: t('form.cancel'),
                onYes: () => {
                  void applyGiftOps(args, [{ op: 'STRIKE', key: entry.key }]).then((result) =>
                    settle(result, t('ledger.struckOut', { giver: entry.giver })),
                  );
                },
              });
            },
          },
        ],
      });
    },
    erase: () => {
      showMenu({
        title: t('erase.title'),
        message: t('erase.ask'),
        cancel: t('erase.keep'),
        actions: [
          { label: t('erase.downloadFirst'), onPress: onDownload },
          {
            label: t('erase.yes'),
            isDestructive: true,
            onPress: () => {
              void attempt(() =>
                giftsControllerErase({
                  client: api,
                  path: { bookingId: args.bookingId },
                  headers: familyHeaders(args.proof.token),
                }),
              ).then((result) => settle(result, t('erase.done')));
            },
          },
        ],
      });
    },
  };
}
