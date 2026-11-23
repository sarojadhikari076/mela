import { ledgerCsv, ledgerCsvWords } from '@mela/buyer-core';
import type { GiftEntry } from '@mela/contracts';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

/**
 * The ledger as a spreadsheet (decision 957), the family's own copy, in the app's language: built
 * on the phone from the ledger already on screen by the storefront's own `ledgerCsv`, written to
 * the phone's cache and handed to the share sheet, into Files, Numbers or WhatsApp. It goes
 * nowhere else.
 */
export function useLedgerFile() {
  const t = useTranslations('gifts');
  const words = useFunctionWords();

  return async (entries: readonly GiftEntry[], fileDay: string) => {
    const csv = ledgerCsv(
      entries,
      ledgerCsvWords((key) => t(key), { day: words.dayOf, time: words.timeOf }),
    );
    const folder = new Directory(Paths.cache, 'ledgers');

    folder.create({ idempotent: true, intermediates: true });

    const file = new File(folder, `${t('csv.file')}-${fileDay}.csv`);

    file.create({ overwrite: true });
    await file.write(csv);

    await shareAsync(file.uri, {
      mimeType: 'text/csv',
      UTI: 'public.comma-separated-values-text',
    }).catch(() => undefined);
  };
}
