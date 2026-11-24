import { useToast } from '@mela/native/toast';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';

import { useVenueCall } from '../../shared/venue-call';

/** What the system's alert asks before a step that can't be undone. */
export type Question = { title: string; body?: string; yes: string; isDangerous?: boolean };

type Request = Parameters<ReturnType<typeof useVenueCall>>[0];

/** The system's own yes or no. */
function ask({ title, body, yes, isDangerous = false }: Question, keep: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, body, [
      {
        text: keep,
        style: 'cancel',
        onPress: () => {
          resolve(false);
        },
      },
      {
        text: yes,
        style: isDangerous ? 'destructive' : 'default',
        onPress: () => {
          resolve(true);
        },
      },
    ]);
  });
}

/**
 * A booking's steps sent to the venue (decision 997): each says it's done, or why not, as a toast;
 * one that can't be undone asks the system's yes first.
 */
export function useVenueSteps(organizationId: string) {
  const t = useTranslations('bookings.booking');
  const { toast } = useToast();
  const call = useVenueCall(organizationId);

  async function step(request: Request, done: string) {
    const problem = await call(request);

    toast.show(
      problem === null
        ? { variant: 'success', label: done }
        : { variant: 'danger', label: problem },
    );
  }

  async function stepAfterYes(question: Question, request: Request, done: string) {
    if (await ask(question, t('keep'))) {
      await step(request, done);
    }
  }

  return { step, stepAfterYes };
}
