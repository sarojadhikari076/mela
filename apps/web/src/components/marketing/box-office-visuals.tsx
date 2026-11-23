import { CreditCard, Minus, Plus, QrCode, Wallet } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import QRCode from 'qrcode';

import { siteUrl } from '../../lib/site';

import { allInRupees, EXAMPLE_EVENT, exampleWhen } from './example-event';
import { money } from './money';
import { PhoneFrame } from './visual-frame';

/**
 * The box office as door staff and sellers see it in the door app (decisions 456 to 458): the
 * sale screen, and the ticket it prints on receipt paper. The words are the door app's own.
 */

const LINES = [
  { key: 'generalEntry', priceMinor: EXAMPLE_EVENT.generalMinor, quantity: 2, left: 38 },
  { key: 'frontOfStage', priceMinor: EXAMPLE_EVENT.frontMinor, quantity: 0, left: 12 },
] as const;

/** As the door app draws them: radio cards, the icon above the label, so no label wraps. */
const METHODS = [
  { key: 'cash', icon: Wallet },
  { key: 'qr', icon: QrCode },
  { key: 'card', icon: CreditCard },
] as const;

export type BoxOfficeSaleVisualProps = { className?: string };

/** Two tickets in the basket, paid in cash, at the price they sell for online. */
export function BoxOfficeSaleVisual({ className = '' }: BoxOfficeSaleVisualProps) {
  const t = useTranslations('marketing.visuals');
  const total = LINES.reduce(
    (sum, { priceMinor, quantity }) => sum + allInRupees(priceMinor) * quantity,
    0,
  );

  return (
    <PhoneFrame className={className} label={t('boxOfficeLabel')}>
      <div className="flex flex-col gap-0.5 border-b border-separator px-5 pt-6 pb-3">
        <Paragraph size="xs" className="font-semibold tracking-wide text-muted uppercase">
          {t('boxOffice')}
        </Paragraph>
        <Paragraph className="text-sm leading-tight font-semibold">{EXAMPLE_EVENT.name}</Paragraph>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-4 py-4">
        <ul className="flex flex-col divide-y divide-separator rounded-lg border border-separator">
          {LINES.map(({ key, priceMinor, quantity, left }) => (
            <li key={key} className="flex items-center justify-between gap-2 px-3 py-2.5">
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{t(key)}</span>
                <span className="text-xs font-medium tabular-nums">
                  {money(allInRupees(priceMinor), 'NPR')}
                </span>
                <span className="text-xs text-muted tabular-nums">
                  {t('leftForYou', { count: left })}
                </span>
              </span>
              <span className="flex items-center gap-2" aria-hidden>
                <span className="grid size-7 place-items-center rounded-full border border-separator text-muted">
                  <Minus className="size-3" />
                </span>
                <span className="w-3 text-center text-sm font-semibold tabular-nums">
                  {quantity}
                </span>
                <span className="grid size-7 place-items-center rounded-full border border-separator">
                  <Plus className="size-3" />
                </span>
              </span>
            </li>
          ))}
        </ul>
        <Paragraph size="xs" className="pt-1 font-semibold tracking-wide text-muted uppercase">
          {t('paidBy')}
        </Paragraph>
        <div className="grid grid-cols-3 gap-1.5 text-center text-xs font-medium">
          {METHODS.map(({ key, icon: MethodIcon }, index) => (
            <span
              key={key}
              className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 ${index === 0 ? 'border-2 border-accent text-foreground' : 'border-separator text-muted'}`}
            >
              <MethodIcon aria-hidden className="size-4" />
              <span className="whitespace-nowrap">{t(key)}</span>
            </span>
          ))}
        </div>
        <span className="mt-auto rounded-full bg-accent px-4 py-2.5 text-center text-sm font-semibold text-accent-foreground tabular-nums">
          {t('completeSale', { total: money(total, 'NPR') })}
        </span>
      </div>
    </PhoneFrame>
  );
}

export type PrintedTicketVisualProps = { className?: string };

/**
 * One ticket on 80 mm receipt paper, as the door app prints it. The QR code is real and drawn on
 * the server by the same library the tickets use, pointing at this page rather than a ticket, so
 * scanning the figure does no harm.
 */
export async function PrintedTicketVisual({ className = '' }: PrintedTicketVisualProps) {
  const [t, locale] = await Promise.all([getTranslations('marketing.visuals'), getLocale()]);
  const qr = await QRCode.toString(`${siteUrl()}/organisers/box-office`, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 0,
    color: { dark: '#111111', light: '#ffffff' },
  });

  return (
    <figure
      aria-label={t('receiptLabel')}
      className={`mx-auto flex w-full max-w-[15rem] -rotate-2 flex-col items-center gap-3 rounded-sm bg-white px-5 pt-6 pb-8 font-mono text-[0.7rem] leading-snug text-neutral-900 ${className}`}
    >
      <span className="text-sm font-semibold tracking-[0.3em]">MELA</span>
      <span className="text-center font-semibold">{EXAMPLE_EVENT.name}</span>
      <span className="text-center text-neutral-600">{EXAMPLE_EVENT.venue}</span>
      <span className="text-center text-neutral-600">{exampleWhen(locale)}</span>
      <span aria-hidden className="w-full border-t border-dashed border-neutral-400" />
      <span className="flex w-full justify-between font-semibold">
        <span>{t('generalEntry')}</span>
        <span>{money(allInRupees(EXAMPLE_EVENT.generalMinor), 'NPR')}</span>
      </span>
      <span
        aria-hidden
        className="size-28 [&>svg]:size-full"
        // Generated here from a fixed address, never from anything a visitor sends.
        dangerouslySetInnerHTML={{ __html: qr }}
      />
      <span className="tracking-widest">ML-8KQ2MD</span>
      <span className="text-center text-neutral-600">
        {t('soldBy', { seller: 'Gate 1', method: t('cash') })}
      </span>
      <span className="text-center font-semibold">{t('showAtDoor')}</span>
    </figure>
  );
}
