import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { availabilityQuery, eventQuery } from '../../shared/public-events';

/**
 * Opening an event from any list (decision 1038): its page and what's on sale start loading as a
 * finger presses in, a beat before it lifts, so the page usually opens with its words already
 * there. Prefetching asks once; a page already fresh in the cache isn't asked for again.
 */
export function useOpenEvent() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return {
    onPressIn: (slug: string) => {
      // Read ahead and kept; a failure here is the page's to show, so it's let go.
      queryClient.query(eventQuery(slug)).catch(() => undefined);
      queryClient.query(availabilityQuery(slug)).catch(() => undefined);
    },
    onOpen: (slug: string) => {
      router.push({ pathname: '/event/[slug]', params: { slug } });
    },
  };
}
