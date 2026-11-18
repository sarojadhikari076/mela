import { Label, Meter, Paragraph } from '@heroui/react';
import type { CurrencyCode, OrganizationPlan } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { money } from '@mela/pricing';
import { StatusChip } from '@mela/ui';
import { getTranslations } from 'next-intl/server';

import { Fact } from '../../shared/fact';
import { Panel } from '../../shared/panel';

const DAILY = new Set(['guestEmailsPerDay', 'smsPerDay']);

/** The words are written to sit inside a sentence, so a heading starts them with a capital. */
const asHeading = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export type PlanAndLimitsProps = { plan: OrganizationPlan; currency: CurrencyCode };

/**
 * What the organisation can do on Mela (decision 496): its standing, its fee in its own currency,
 * and each limit with how much of it is used. A per-event limit has no single number used, so it
 * says what each event may have instead.
 */
export async function PlanAndLimits({ plan, currency }: PlanAndLimitsProps) {
  const t = await getTranslations('settings.plan');
  const names = await getTranslations('limits');
  const fee = plan.fees.find((candidate) => candidate.currency === currency);
  const amount = (minor: number) => formatMoney(money(minor, currency));

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Panel description={t('description')} title={t('title')}>
        <dl className="flex flex-col gap-4">
          <Fact layout="beside" label={t('trustLevel')}>
            {t(`trust.${plan.trustLevel}`)}
          </Fact>
          {fee && (
            <Fact layout="beside" label={t('fee', { currency })}>
              {fee.fixedMinor > 0
                ? t('feeTerms', {
                    percent: fee.percentBp / 100,
                    fixed: amount(fee.fixedMinor),
                    cap: amount(fee.capMinor),
                  })
                : t('feePercentOnly', { percent: fee.percentBp / 100, cap: amount(fee.capMinor) })}
            </Fact>
          )}
        </dl>
      </Panel>

      <Panel title={t('limitsTitle')}>
        <ul className="flex flex-col gap-5">
          {plan.limits.map(({ key, limit, used }) => (
            <li key={key} className="flex flex-col gap-1">
              {used === null ? (
                <>
                  <Paragraph size="sm" className="font-medium">
                    {asHeading(names(key))}
                  </Paragraph>
                  <Paragraph size="sm" className="text-muted">
                    {t('perEvent', { limit })}
                  </Paragraph>
                </>
              ) : (
                <Meter
                  color={
                    used >= limit
                      ? 'danger'
                      : used / Math.max(limit, 1) >= 0.8
                        ? 'warning'
                        : 'accent'
                  }
                  maxValue={Math.max(limit, 1)}
                  size="sm"
                  value={Math.min(used, limit)}
                  valueLabel={t('used', { used, limit })}
                >
                  <Label>{asHeading(names(key))}</Label>
                  <Meter.Output />
                  <Meter.Track>
                    <Meter.Fill />
                  </Meter.Track>
                </Meter>
              )}
              {used !== null && used >= limit && (
                <StatusChip className="self-start" tone="problem">
                  {t('full')}
                </StatusChip>
              )}
              {DAILY.has(key) && (
                <Paragraph size="sm" className="text-muted">
                  {t('today')}
                </Paragraph>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
