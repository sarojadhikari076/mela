'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import { platformPayoutsControllerExport } from '@mela/api-client';
import { PendingButton } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';

export type BankFileButtonProps = { payoutIds: readonly string[]; fileName: string };

/**
 * The bank's bulk transfer file for the approved payouts listed, with full account numbers, made
 * once: the payouts in it are marked sent, and the platform log says who made it (decision 466).
 */
export function BankFileButton({ payoutIds, fileName }: BankFileButtonProps) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);

  async function make() {
    setIsBusy(true);

    const failure = await downloadCsv(fileName, () =>
      platformPayoutsControllerExport({
        client: browserApi,
        body: { payoutIds: [...payoutIds] },
        parseAs: 'text',
      }),
    );

    setIsBusy(false);

    if (failure) {
      toast.danger(failure);

      return;
    }

    toast.success(`${String(payoutIds.length)} marked sent. Upload the file to the bank`);
    router.refresh();
  }

  return (
    <PendingButton
      icon={ArrowDownToLine}
      isDisabled={payoutIds.length === 0}
      isPending={isBusy}
      onPress={() => void make()}
    >
      Make the bank file ({payoutIds.length})
    </PendingButton>
  );
}
