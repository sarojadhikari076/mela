'use client';

import { ordersControllerExportSalesByEvent } from '@ticketpulse/api-client';

import { browserApi } from '../../lib/browser/browser-api';
import { DownloadButton } from '../../shared/data/download-button';

/** Every event's takings, fees and what the organiser receives, for an accountant. */
export function FinanceDownload({ organizationId }: { organizationId: string }) {
  return (
    <DownloadButton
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
