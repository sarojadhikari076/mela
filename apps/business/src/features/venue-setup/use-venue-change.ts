import { confirm } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { useVenueCall } from '../../shared/venue-call';

type Request = Parameters<ReturnType<typeof useVenueCall>>[0];

type RemoveArgs = {
  /** The thing's name, in the question. */
  name: string;
  /** What removing it means, as the dashboard says it: bookings and quotes keep their copy. */
  body: string;
  request: Request;
};

/**
 * A change to the venue from one of its sheets (decision 1020): sent, the venue's answers read
 * again (the calendar, the bookings and every quote's price card with them), a toast, and the
 * sheet closed; or why not, for the form to show. Removing asks first, from the sheet it's in.
 */
export function useVenueChange(organizationId: string) {
  const t = useTranslations('venue.items');
  const words = useTranslations('venueApp');
  const call = useVenueCall(organizationId);
  const router = useRouter();
  const { toast } = useToast();

  return {
    save: async (request: Request, done: string): Promise<string | null> => {
      const problem = await call(request);

      if (problem === null) {
        toast.show({ variant: 'success', label: done });
        router.back();
      }

      return problem;
    },
    remove: ({ name, body, request }: RemoveArgs) => {
      confirm({
        title: t('removeTitle', { name }),
        message: body,
        yes: t('confirmRemove'),
        no: words('keep'),
        onYes: () => {
          void call(request).then((problem) => {
            if (problem === null) {
              toast.show({ variant: 'success', label: words('removed', { name }) });
              router.back();
            } else {
              toast.show({ variant: 'danger', label: problem });
            }
          });
        },
      });
    },
  };
}
