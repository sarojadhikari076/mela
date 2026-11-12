import { FEATURES, type FeatureMap, type FeatureSwitches } from '@mela/contracts';

/**
 * Every switch for one organisation (decision 493): its own override, else the platform's switch,
 * else on, so a feature nobody has touched is never hidden by a missing row.
 */
export function resolveFeatures(overrides: FeatureSwitches, platform: FeatureSwitches): FeatureMap {
  return Object.fromEntries(
    FEATURES.map((feature) => [feature, overrides[feature] ?? platform[feature] ?? true]),
  ) as FeatureMap;
}
