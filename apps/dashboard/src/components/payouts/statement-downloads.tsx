'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import {
  Button,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Spinner,
  toast,
} from '@heroui/react';
import { ledgerControllerDoorFees, ledgerControllerExport } from '@mela/api-client';
import type { CurrencyCode } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { downloadCsv } from '../../lib/browser/download';
import { useProblem } from '../../lib/browser/use-problem';

export type StatementDownloadsProps = { organizationId: string; currency: CurrencyCode };

type Download = 'statement' | 'doorFees';

/**
 * The two files an accountant asks for, behind one button that says what it is: the whole
 * statement in this currency, and every door sale's fee to Mela (decision 470). They were two
 * icon-only buttons side by side, with nothing to tell them apart.
 */
export function StatementDownloads({ organizationId, currency }: StatementDownloadsProps) {
  const t = useTranslations('payouts');
  const sayProblem = useProblem();
  const [isBusy, setIsBusy] = useState(false);
  const query = { client: browserApi, path: { orgId: organizationId }, query: { currency } };

  async function download(which: Download) {
    setIsBusy(true);

    const failure =
      which === 'statement'
        ? await downloadCsv(
            `payouts statement ${currency}`,
            () => ledgerControllerExport({ ...query, parseAs: 'text' }),
            sayProblem,
          )
        : await downloadCsv(
            `${t('doorFeeStatement')} ${currency}`,
            () => ledgerControllerDoorFees({ ...query, parseAs: 'text' }),
            sayProblem,
          );

    if (failure) {
      toast.danger(failure);
    }

    setIsBusy(false);
  }

  return (
    <DropdownRoot>
      <Button isPending={isBusy} variant="secondary">
        {isBusy ? <Spinner color="current" size="sm" /> : <ArrowDownToLine aria-hidden />}
        {t('download.button')}
      </Button>
      <DropdownPopover placement="bottom end">
        <DropdownMenu
          aria-label={t('download.button')}
          onAction={(key) => void download(key === 'doorFees' ? 'doorFees' : 'statement')}
        >
          <DropdownItem id="statement" textValue={t('download.statement')}>
            <Label>{t('download.statement')}</Label>
          </DropdownItem>
          <DropdownItem id="doorFees" textValue={t('download.doorFees')}>
            <Label>{t('download.doorFees')}</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}
