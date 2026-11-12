import type {
  FeeOverrideState,
  FeeSource,
  PlatformSettingValue,
  SmsFees,
  TrustLevel,
} from '@mela/contracts';
import { feeScheduleFor, messageFeeFor, type FeeSchedule } from '@mela/pricing';

/** An override as the resolver needs it. The window is half-open: `[validFrom, validTo)`. */
export type StoredOverride = FeeSchedule & {
  currency: string;
  validFrom: Date;
  validTo: Date | null;
};

export type ResolvedFee = FeeSchedule & { source: FeeSource };

type FeeArgs = {
  currency: string;
  overrides: readonly StoredOverride[];
  platform: PlatformSettingValue<'fees.schedules'>;
  now: Date;
};

export function overrideState(
  { validFrom, validTo }: Pick<StoredOverride, 'validFrom' | 'validTo'>,
  now: Date,
): FeeOverrideState {
  if (now < validFrom) {
    return 'SCHEDULED';
  }

  return validTo !== null && now >= validTo ? 'ENDED' : 'ACTIVE';
}

const scheduleOf = ({ percentBp, fixedMinor, capMinor }: FeeSchedule): FeeSchedule => ({
  percentBp,
  fixedMinor,
  capMinor,
});

/**
 * The fee an organisation is charged in one currency now (decision 494): its override in force,
 * else the platform's setting for the currency, else the code's default in `@mela/pricing`. The
 * exclusion constraint on `organization_fee_override` means at most one override is in force.
 */
export function resolveFee({ currency, overrides, platform, now }: FeeArgs): ResolvedFee {
  const override = overrides.find(
    (candidate) => candidate.currency === currency && overrideState(candidate, now) === 'ACTIVE',
  );

  if (override) {
    return { ...scheduleOf(override), source: 'OVERRIDE' };
  }

  const setting = (platform as Partial<Record<string, FeeSchedule>>)[currency];

  if (setting) {
    return { ...scheduleOf(setting), source: 'PLATFORM' };
  }

  return { ...feeScheduleFor(currency), source: 'DEFAULT' };
}

/**
 * What SMS costs a buyer in a currency: the platform's price, else the code's. Null where there is
 * neither, which means SMS isn't offered, never that it's free.
 */
export function resolveSmsFees(
  currency: string,
  platform: PlatformSettingValue<'fees.sms'>,
): SmsFees | null {
  const setting = (platform as Partial<Record<string, SmsFees>>)[currency];

  if (setting) {
    return { home: setting.home, abroad: setting.abroad };
  }

  const home = messageFeeFor(currency, 'SMS', 'HOME');
  const abroad = messageFeeFor(currency, 'SMS', 'ABROAD');

  return home === null || abroad === null ? null : { home, abroad };
}

type HoldSettings = { holdDaysNew: number; holdDaysStandard: number };

/**
 * Days a payout waits (stream A): the organisation's own, else its trust level's. A new organiser's
 * count from the event's end, everyone else's from the payment, which is stream A's to apply.
 */
type HoldPolicy = { trustLevel: TrustLevel; payoutHoldDays: number | null };

export function resolveHoldDays(
  { trustLevel, payoutHoldDays }: HoldPolicy,
  { holdDaysNew, holdDaysStandard }: HoldSettings,
): number {
  if (payoutHoldDays !== null) {
    return payoutHoldDays;
  }

  return trustLevel === 'NEW' ? holdDaysNew : holdDaysStandard;
}
