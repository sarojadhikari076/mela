import type { Feature } from '@mela/contracts';

import { DomainError } from '#core/errors/domain-error.js';

/** Mela has switched this off for the organisation, or for everyone (decision 498). */
export class FeatureOffError extends DomainError {
  readonly code = 'FEATURE_OFF';
  readonly status = 403;
  readonly title = 'Mela has switched this off for your organisation';

  constructor(feature: Feature) {
    super(undefined, { feature });
  }
}
