import { RouteError, RouteMissing } from '@mela/native/ui/route-states';
import { useRouter, type ErrorBoundaryProps } from 'expo-router';
import { useTranslations } from 'use-intl';

/**
 * The root stack's boundary for a screen that throws while drawing (decision 1064): the screen
 * says so in the reader's language and tries again, and the app around it stays.
 */
export function ScreenError({ retry }: ErrorBoundaryProps) {
  const t = useTranslations('screen');

  return (
    <RouteError
      description={t('failedBody')}
      retry={retry}
      retryLabel={t('retry')}
      title={t('failed')}
    />
  );
}

/** A link to a screen this version doesn't have (decision 1064), with the way to the start. */
export function ScreenMissing() {
  const t = useTranslations('screen');
  const router = useRouter();

  return (
    <RouteMissing
      description={t('missingBody')}
      home={t('home')}
      onHome={() => {
        router.replace('/');
      }}
      title={t('missing')}
    />
  );
}
