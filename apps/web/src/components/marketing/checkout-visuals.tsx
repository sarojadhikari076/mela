import { CreditCard, Smartphone } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { arriveAfter } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import type { ComponentType, SVGProps } from 'react';

import { allIn, EXAMPLE_ABROAD, EXAMPLE_EVENT, exampleWhen } from './example-event';
import { money } from './money';
import { PhoneFrame } from './visual-frame';

type Method = { label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

export type CheckoutVisualProps = {
  /** Khalti and eSewa take real rupees, so the figure may show them (decision 780). */
  wallets: boolean;
  className?: string;
};

/**
 * Checkout's payment step on a phone, showing only what production takes: the Kathmandu gig paid
 * by wallet once wallets are live, and until then the Sydney show paid by card. Wallets are named
 * in text, not drawn as logos, until merchant agreements allow it (decision 583).
 */
export function CheckoutVisual({ wallets, className = '' }: CheckoutVisualProps) {
  const t = useTranslations('marketing.visuals');
  const locale = useLocale();
  const event = wallets
    ? { name: EXAMPLE_EVENT.name, currency: 'NPR' as const, priceMinor: EXAMPLE_EVENT.generalMinor }
    : {
        name: EXAMPLE_ABROAD.name,
        currency: EXAMPLE_ABROAD.currency,
        priceMinor: EXAMPLE_ABROAD.generalMinor,
      };
  const total = money(allIn(event.priceMinor, event.currency) * 2, event.currency);
  const methods: Method[] = wallets
    ? [
        { label: 'Khalti', icon: Smartphone },
        { label: 'eSewa', icon: Smartphone },
        { label: t('cards'), icon: CreditCard },
      ]
    : [
        { label: t('card'), icon: CreditCard },
        { label: t('applePay'), icon: Smartphone },
        { label: t('googlePay'), icon: Smartphone },
      ];

  return (
    <PhoneFrame className={className} label={wallets ? t('checkoutLabel') : t('cardCheckoutLabel')}>
      <div className="flex flex-col gap-1 border-b border-separator px-5 pt-6 pb-4">
        <Paragraph className="text-sm leading-tight font-semibold">{event.name}</Paragraph>
        <Paragraph size="xs" className="leading-snug text-pretty text-muted">
          {exampleWhen(locale, !wallets)}
        </Paragraph>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-5 py-4">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="text-muted">{wallets ? t('order1') : t('cardOrder')}</span>
          <span className="font-medium tabular-nums">{total}</span>
        </div>
        <Paragraph size="xs" className="pt-1 font-semibold tracking-wide text-muted uppercase">
          {t('payWith')}
        </Paragraph>
        <ul className="flex flex-col gap-2 text-sm">
          {methods.map(({ label, icon: MethodIcon }, index) => (
            <li
              key={label}
              className={`arrive flex items-center gap-3 rounded-lg border px-3 py-2.5 ${index === 0 ? 'border-2 border-accent' : 'border-separator text-muted'}`}
              style={arriveAfter(200 + index * 120)}
            >
              <span
                aria-hidden
                className={`grid size-4 place-items-center rounded-full border-2 ${index === 0 ? 'border-accent' : 'border-default'}`}
              >
                {index === 0 && <span className="size-1.5 rounded-full bg-accent" />}
              </span>
              <MethodIcon aria-hidden className="size-4 text-muted" />
              <span className={index === 0 ? 'font-medium' : ''}>{label}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3 border-t border-separator pt-3">
            <span className="text-xs text-muted">{t('total')}</span>
            <span className="text-lg font-semibold tabular-nums">{total}</span>
          </div>
          <span className="rounded-full bg-accent px-4 py-2.5 text-center text-sm font-semibold whitespace-nowrap text-accent-foreground">
            {wallets
              ? t('payWithWallet', { total, wallet: methods[0]?.label ?? '' })
              : t('payTotal', { total })}
          </span>
        </div>
      </div>
    </PhoneFrame>
  );
}
