'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import { PendingButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { downloadCsv } from '../../lib/browser/download';
import { useProblem } from '../../lib/browser/use-problem';

import { ToolbarLabel } from './list-toolbar';

export type DownloadButtonProps = {
  fileName: string;
  request: Parameters<typeof downloadCsv>[1];
  /** For a page with two downloads, what this one is. "Download" otherwise. */
  label?: string;
};

/** For a toolbar. Saves whatever the list's filters currently match. */
export function DownloadButton({ fileName, request, label }: DownloadButtonProps) {
  const t = useTranslations('list');
  const sayProblem = useProblem();
  const [isBusy, setIsBusy] = useState(false);

  async function download() {
    setIsBusy(true);

    const failure = await downloadCsv(fileName, request, sayProblem);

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
      <ToolbarLabel>{label ?? t('download')}</ToolbarLabel>
    </PendingButton>
  );
}
