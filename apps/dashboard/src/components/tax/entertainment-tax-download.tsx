'use client';

import { taxReportControllerExport } from '@mela/api-client';
import type { EntertainmentTaxQuery } from '@mela/contracts';

import { browserApi } from '../../lib/browser/browser-api';
import { DownloadButton } from '../../shared/data/download-button';

export type EntertainmentTaxDownloadProps = {
  organizationId: string;
  query: EntertainmentTaxQuery;
};

/** The report as on screen, for an accountant. */
export function EntertainmentTaxDownload({ organizationId, query }: EntertainmentTaxDownloadProps) {
  return (
    <DownloadButton
      isLabelled
      fileName="entertainment tax"
      request={() =>
        taxReportControllerExport({
          client: browserApi,
          path: { orgId: organizationId },
          query,
          parseAs: 'text',
        })
      }
    />
  );
}
