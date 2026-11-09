'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { Button, Spinner, toast } from '@heroui/react';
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
    <Button isPending={isBusy} variant="ghost" onPress={() => void download()}>
      {({ isPending }) => (
        <>
          {isPending ? <Spinner color="current" size="sm" /> : <ArrowDownToLine aria-hidden />}
          <ToolbarLabel>Download</ToolbarLabel>
        </>
      )}
    </Button>
  );
}
