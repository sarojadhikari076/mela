import type { TableEntry } from '@mela/buyer-core';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { TableScreen } from '../../../features/gifts/table-screen';
import { useGiftTable } from '../../../features/gifts/use-gift-table';
import { FunctionPage, type FunctionPageProps } from '../../../shared/family/with-function';

function Table({ proof, bookingId }: FunctionPageProps) {
  const t = useTranslations('gifts');
  const words = useTranslations('common');
  const router = useRouter();
  const { toast } = useToast();
  const table = useGiftTable(bookingId, proof);

  /** A write the phone couldn't keep is said at once, never passed off as kept. */
  const kept = async (change: () => Promise<void>) => {
    try {
      await change();
    } catch {
      toast.show({ variant: 'danger', label: t('table.notKept') });
    }
  };

  const openEntry = (entry: TableEntry, change: () => void) => {
    showMenu({
      title: entry.giver,
      cancel: words('cancel'),
      actions: entry.isSent
        ? [
            {
              label: t('table.strike'),
              isDestructive: true,
              onPress: () => {
                confirm({
                  title: t('table.strikeAsk', { giver: entry.giver }),
                  yes: t('table.strikeYes'),
                  no: t('form.cancel'),
                  onYes: () => void kept(() => table.strike(entry.key)),
                });
              },
            },
          ]
        : [
            { label: t('table.change'), onPress: change },
            {
              label: t('table.drop'),
              isDestructive: true,
              onPress: () => void kept(() => table.drop(entry.key)),
            },
          ],
    });
  };

  const signOut = () => {
    if (table.waiting === 0) {
      void table.signOut();
      return;
    }

    confirm({
      title: t('table.signOutAsk', { count: table.waiting }),
      yes: t('table.signOutYes'),
      no: t('table.keepWriting'),
      onYes: () => void table.signOut(),
    });
  };

  return (
    <TableScreen
      book={table.book}
      onChange={(key, fields) => kept(() => table.change(key, fields))}
      onOpenEntry={openEntry}
      onProve={() => {
        router.push({
          pathname: '/function-gate',
          params: { next: `/function/${bookingId}/table` },
        });
      }}
      onSignOut={signOut}
      onWrite={(fields) => kept(() => table.write(fields))}
      opening={table.opening}
      sending={table.sending}
      waiting={table.waiting}
    />
  );
}

/**
 * The gift table on this phone (doc 22's P2d), for whoever the host trusts with it: written
 * first to the phone's encrypted database, then sent, with or without signal.
 */
export default function FunctionTableRoute() {
  return <FunctionPage page={Table} />;
}
