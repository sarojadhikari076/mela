'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import {
  Button,
  Paragraph,
  SheetBody,
  SheetClose,
  SheetFooter,
  SheetHeader,
  SheetHeading,
  Spinner,
} from '@heroui/react';
import { promoCodesControllerExportCodes } from '@mela/api-client';
import type { PromoBatchResult } from '@mela/contracts';
import { Problem, SheetPanel } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';

export type PromoCodesReadyProps = {
  generated: PromoBatchResult;
  path: { orgId: string; eventId: string };
  onClose: () => void;
};

/** What a generated batch leaves behind: how many there are, and the file to hand them out from. */
export function PromoCodesReady({ generated, path, onClose }: PromoCodesReadyProps) {
  const t = useTranslations('promotions.drawer');
  const [problem, setProblem] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  async function download(name: string) {
    setIsDownloading(true);

    const failure = await downloadCsv(`promo-codes ${name}`, () =>
      promoCodesControllerExportCodes({
        client: browserApi,
        path,
        query: { batch: name },
        parseAs: 'text',
      }),
    );

    if (failure) {
      setProblem(failure);
    }

    setIsDownloading(false);
  }

  return (
    <SheetPanel label={t('readyLabel')} width="md" onClose={onClose}>
      <SheetHeader>
        <SheetHeading>{t('readyTitle', { count: generated.created })}</SheetHeading>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-3">
        <Paragraph size="sm" className="text-muted">
          {t('readyHint', { name: generated.name })}
        </Paragraph>
      </SheetBody>
      <SheetFooter className="flex-col items-stretch">
        {problem && <Problem message={problem} />}
        <Button fullWidth isPending={isDownloading} onPress={() => void download(generated.name)}>
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <ArrowDownToLine aria-hidden />}
              {t('download')}
            </>
          )}
        </Button>
        <SheetClose>
          <Button fullWidth variant="tertiary">
            {t('done')}
          </Button>
        </SheetClose>
      </SheetFooter>
    </SheetPanel>
  );
}
