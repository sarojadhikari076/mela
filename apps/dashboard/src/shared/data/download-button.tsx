'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import { PendingButton } from '@mela/ui';
import { useState } from 'react';

import { downloadCsv } from '../../lib/browser/download';

import { ToolbarLabel } from './list-toolbar';

export type DownloadButtonProps = {
  fileName: string;
  request: Parameters<typeof downloadCsv>[1];
};

/** For a toolbar. Saves whatever the list's filters currently match. */
export function DownloadButton({ fileName, request }: DownloadButtonProps) {
  const [isBusy, setIsBusy] = useState(false);

  async function download() {
    setIsBusy(true);

    const failure = await downloadCsv(fileName, request);

    if (failure) {
      toast.danger(failure);
    }

    setIsBusy(false);
  }

  return (
    <PendingButton
      icon={ArrowDownToLine}
      isPending={isBusy}
      variant="ghost"
      onPress={() => void download()}
    >
      <ToolbarLabel>Download</ToolbarLabel>
    </PendingButton>
  );
}
