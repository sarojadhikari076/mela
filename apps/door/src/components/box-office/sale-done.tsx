'use client';

import { CircleCheck, Printer } from '@gravity-ui/icons';
import { Button, ButtonGroup, Heading, Paragraph } from '@heroui/react';
import type { BoxOfficeSale } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import Image from 'next/image';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { browserApi } from '../../lib/browser-api';

export type SaleDoneProps = {
  sale: BoxOfficeSale;
  onNext: () => void;
};

/** The QR as the server drew it, black on white whatever the theme, for a phone to photograph. */
function qrSource(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * A finished sale: the tickets to show across the counter, and to print, at receipt width for a
 * thermal printer or A4 for any other (decision 458). Nothing exists to print before it is sold.
 */
export function SaleDone({ sale, onNext }: SaleDoneProps) {
  const t = useTranslations('sell.done');
  const [isPrinting, setIsPrinting] = useState<'receipt' | 'a4' | null>(null);
  const [problem, setProblem] = useState(false);

  async function print(format: 'receipt' | 'a4') {
    setIsPrinting(format);
    setProblem(false);

    try {
      const base = browserApi.getConfig().baseUrl ?? '';
      const response = await fetch(
        `${base}/v1/orders/${sale.orderCode}/tickets.pdf?format=${format}`,
        { headers: { 'x-order-token': sale.orderToken }, credentials: 'include' },
      );

      if (!response.ok) {
        throw new Error(String(response.status));
      }

      window.open(URL.createObjectURL(await response.blob()), '_blank', 'noopener');
    } catch {
      setProblem(true);
    } finally {
      setIsPrinting(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-1 text-center">
        <CircleCheck aria-hidden className="size-10 text-success" />
        <Heading level={2} className="text-xl font-semibold">
          {t('heading', { code: sale.orderCode })}
        </Heading>
        <Paragraph className="text-lg tabular-nums">
          {t(`paid.${sale.payment}`, { total: formatMoney(sale.total) })}
        </Paragraph>
        {(sale.isEmailed || sale.isTexted) && (
          <Paragraph size="sm" className="text-muted">
            {sale.isEmailed && sale.isTexted
              ? t('sentBoth')
              : sale.isEmailed
                ? t('emailed')
                : t('texted')}
          </Paragraph>
        )}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {sale.tickets.map((ticket) => (
          <li key={ticket.id} className="flex flex-col items-center gap-1 rounded-xl bg-white p-3">
            <Image
              unoptimized
              alt={t('qr', { name: ticket.name })}
              className="size-56"
              height={224}
              src={qrSource(ticket.qrSvg)}
              width={224}
            />
            <span className="text-sm font-medium text-black">{ticket.name}</span>
            <span className="font-mono text-sm tracking-widest text-black">{ticket.doorCode}</span>
          </li>
        ))}
      </ul>
      <ButtonGroup fullWidth variant="secondary">
        <Button isPending={isPrinting === 'receipt'} onPress={() => void print('receipt')}>
          <Printer aria-hidden />
          {t('printReceipt')}
        </Button>
        <Button isPending={isPrinting === 'a4'} onPress={() => void print('a4')}>
          <ButtonGroup.Separator />
          <Printer aria-hidden />
          {t('printA4')}
        </Button>
      </ButtonGroup>
      {problem && (
        <Paragraph size="sm" className="text-danger" role="alert">
          {t('printProblem')}
        </Paragraph>
      )}
      <Button fullWidth size="lg" onPress={onNext}>
        {t('next')}
      </Button>
    </div>
  );
}
