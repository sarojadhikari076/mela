'use client';

import { ledgerControllerDoorFees } from '@mela/api-client';
import type { CurrencyCode } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../lib/browser/browser-api';
import { DownloadButton } from '../../shared/data/download-button';

export type DoorFeeDownloadProps = { organizationId: string; currency: CurrencyCode };

/** Every door sale's fee to Mela, and when each was settled (decision 470). */
export function DoorFeeDownload({ organizationId, currency }: DoorFeeDownloadProps) {
  const t = useTranslations('payouts');

  return (
    <DownloadButton
      fileName={`${t('doorFeeStatement')} ${currency}`}
      label={t('doorFeeButton')}
      request={() =>
        ledgerControllerDoorFees({
          client: browserApi,
          path: { orgId: organizationId },
          query: { currency },
          parseAs: 'text',
        })
      }
    />
  );
}
