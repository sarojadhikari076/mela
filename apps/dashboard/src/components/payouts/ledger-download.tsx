'use client';

import { ledgerControllerExport } from '@mela/api-client';
import type { CurrencyCode } from '@mela/contracts';

import { browserApi } from '../../lib/browser/browser-api';
import { DownloadButton } from '../../shared/data/download-button';

export type LedgerDownloadProps = { organizationId: string; currency: CurrencyCode };

/** The whole statement in one currency, oldest first, for an accountant. */
export function LedgerDownload({ organizationId, currency }: LedgerDownloadProps) {
  return (
    <DownloadButton
      fileName={`payouts statement ${currency}`}
      request={() =>
        ledgerControllerExport({
          client: browserApi,
          path: { orgId: organizationId },
          query: { currency },
          parseAs: 'text',
        })
      }
    />
  );
}
