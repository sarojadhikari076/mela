import { LIMIT_LABELS, type LimitReachedMeta } from '@mela/contracts';

import { DomainError } from '#core/errors/domain-error.js';

/**
 * A limit refused the change (decision 496). 409, because the request is fine and the
 * organisation's state is what stops it; the meta says which limit, how much is used and the most
 * allowed, so the dashboard can say so in the person's language.
 */
export class LimitReachedError extends DomainError {
  readonly code = 'LIMIT_REACHED';
  readonly status = 409;
  readonly title = 'This would go past a limit on your plan';

  constructor(meta: LimitReachedMeta) {
    super(
      `Your plan allows ${String(meta.max)} ${LIMIT_LABELS[meta.limit]}, and you have ${String(meta.used)}. Mela support can raise it.`,
      meta,
    );
  }
}
