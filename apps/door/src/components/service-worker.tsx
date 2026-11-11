'use client';

import { useEffect } from 'react';

/**
 * Production only: a development server changes its files constantly, and a worker caching them
 * would serve stale code. The worker keeps the app itself opening with no signal.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      // The build's name in the address makes each build a new worker, with its own cache.
      const build = encodeURIComponent(process.env.NEXT_PUBLIC_BUILD_NAME ?? '');

      void navigator.serviceWorker
        .register(`/sw.js?build=${build}`, { scope: '/' })
        .catch(() => undefined);
    }
  }, []);

  return null;
}
