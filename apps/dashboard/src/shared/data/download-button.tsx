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
  /**
   * Says its word at every width. A toolbar's download drops to its icon when the toolbar is
   * narrow, beside a search box that says what the list is; one standing alone in a page's
   * header has nothing beside it to say what the arrow saves.
   */
  isLabelled?: boolean;
};

/** For a toolbar. Saves whatever the list's filters currently match. */
export function DownloadButton({
  fileName,
  request,
  label,
  isLabelled = false,
}: DownloadButtonProps) {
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
      variant={isLabelled ? 'secondary' : 'tertiary'}
      onPress={() => void download()}
    >
      {isLabelled ? (
        (label ?? t('download'))
      ) : (
        <ToolbarLabel>{label ?? t('download')}</ToolbarLabel>
      )}
    </PendingButton>
  );
}
