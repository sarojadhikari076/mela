import { createApiClient } from '@mela/api-client';

import { stepUpOf } from '../step-up-kind';

import { requestStepUp } from './step-up';

/** For client components. Server components use `getApiClient` and forward the cookie. */
export const browserApi = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? '',
  credentials: 'include',
});

/**
 * Protected work refused for want of two-step (ADR 0015) opens the step-up sheet wherever it was
 * asked from, so no form has to know about it: the form still says why it failed, and once the
 * sheet is passed the same press works.
 */
browserApi.interceptors.error.use((error, response) => {
  const kind = stepUpOf(response?.status, (error as { code?: unknown } | null)?.code);

  if (kind) {
    requestStepUp(kind);
  }

  return error;
});
