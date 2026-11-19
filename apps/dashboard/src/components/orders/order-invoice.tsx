'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { toast } from '@heroui/react';
import { attempt, organizationInvoiceControllerPdf } from '@mela/api-client';
import type { OrderInvoice as Invoice } from '@mela/contracts';
import { PendingButton, saveBlob } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

export type OrderInvoiceProps = {
  organizationId: string;
  orderId: string;
  code: string;
  invoice: Invoice;
};

/**
 * The order's invoice, by its number in its fiscal year, and the PDF in the reader's language
 * (decision 468). The buyer gets the same from their order's page.
 */
export function OrderInvoice({ organizationId, orderId, code, invoice }: OrderInvoiceProps) {
  const t = useTranslations('orderDetail');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const sayProblem = useProblem();
  const [isBusy, setIsBusy] = useState(false);

  async function download() {
    setIsBusy(true);

    const result = await attempt(() =>
      organizationInvoiceControllerPdf({
        client: browserApi,
        path: { orgId: organizationId, orderId },
        query: { language },
        parseAs: 'blob',
      }),
    );

    setIsBusy(false);

    if (result.ok && result.data instanceof Blob) {
      saveBlob(`invoice-${code}.pdf`, result.data);
    } else {
      toast.danger(result.ok ? t('downloadInvoiceFailed') : sayProblem(result));
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted">
        {t(invoice.kind === 'TAX_INVOICE' ? 'taxInvoice' : 'invoice', {
          number: invoice.number,
          fiscalYear: invoice.fiscalYear,
        })}
      </span>
      <PendingButton
        icon={ArrowDownToLine}
        isPending={isBusy}
        size="sm"
        variant="tertiary"
        onPress={() => void download()}
      >
        {t('downloadInvoice')}
      </PendingButton>
    </div>
  );
}
