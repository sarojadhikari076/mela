'use client';

import { ordersControllerExportSalesByEvent } from '@mela/api-client';

import { browserApi } from '../../lib/browser/browser-api';
import { DownloadButton } from '../../shared/data/download-button';

export type FinanceDownloadProps = { organizationId: string };

/** Every event's takings, fees and what the organiser receives, for an accountant. */
export function FinanceDownload({ organizationId }: FinanceDownloadProps) {
  return (
    <DownloadButton
      isLabelled
      fileName="sales by event"
      request={() =>
        ordersControllerExportSalesByEvent({
          client: browserApi,
          path: { orgId: organizationId },
          parseAs: 'text',
        })
      }
    />
  );
}
