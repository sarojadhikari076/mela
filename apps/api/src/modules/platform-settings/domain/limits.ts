import {
  ORGANIZATION_LIMITS,
  type LimitKey,
  type LimitOverrides,
  type LimitValues,
  type TrustLevel,
} from '@mela/contracts';

type LimitPolicy = { trustLevel: TrustLevel; limitOverrides: LimitOverrides };
type LimitSettings = { new: LimitValues; standard: LimitValues };

/**
 * One limit for one organisation (decision 492): its own override, else its trust level's default
 * from the settings, and never more than the ceiling in code, so nothing stored can raise it.
 */
export function resolveLimit(
  key: LimitKey,
  { trustLevel, limitOverrides }: LimitPolicy,
  settings: LimitSettings,
): number {
  const defaults = trustLevel === 'NEW' ? settings.new : settings.standard;

  return Math.min(limitOverrides[key] ?? defaults[key], ORGANIZATION_LIMITS[key].ceiling);
}
