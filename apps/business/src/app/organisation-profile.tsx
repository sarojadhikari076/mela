import {
  attempt,
  organizationsControllerProfile,
  organizationsControllerSetProfile,
} from '@mela/api-client';
import { DEFAULT_LANGUAGE, organizationProfileSchema } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { useToast } from '@mela/native/toast';
import { ErrorState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { Stack } from 'expo-router';
import { Button } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { PublicProfileForm } from '../features/organisation/public-profile-form';
import { WEB_URL } from '../lib/config';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';

/**
 * Settings › Organisation › Public profile (decision 1021): read, saved on the API, and the page
 * itself a tap away in the phone's browser.
 */
export default function OrganisationProfileRoute() {
  const t = useTranslations('orgProfile');
  const pages = useTranslations('orgPages');
  const locale = useLocale();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const queryKey = ['public-profile', orgId] as const;
  const profile = useQuery({
    queryKey,
    queryFn: async () => {
      const reply = await organizationsControllerProfile({
        client: api,
        path: { orgId },
        throwOnError: true,
      });

      return organizationProfileSchema.parse(reply.data);
    },
    enabled: organisation !== null,
  });

  if (organisation === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: pages('profile') }} />
      <SettingsPage>
        <Text className="text-base text-muted">{t('description')}</Text>
        {profile.data === undefined ? (
          profile.isError ? (
            <ErrorState
              onRetry={() => {
                void profile.refetch();
              }}
              retry={t('retry')}
              title={t('failed')}
            />
          ) : (
            <RowsSkeleton rows={4} />
          )
        ) : (
          <PublicProfileForm
            onSave={async (body) => {
              const result = await attempt(() =>
                organizationsControllerSetProfile({ client: api, path: { orgId }, body }),
              );

              if (!result.ok) {
                return sayProblem(result);
              }

              await queryClient.invalidateQueries({ queryKey });
              toast.show({ variant: 'success', label: t('saved') });

              return null;
            }}
            profile={profile.data}
          />
        )}
        <Button
          onPress={() => {
            // English at the web's plain addresses, Nepali under `/ne` (decision 440).
            const prefix = locale === DEFAULT_LANGUAGE ? '' : `/${locale}`;

            void openURL(`${WEB_URL}${prefix}/o/${organisation.slug}`);
          }}
          variant="secondary"
        >
          <Icon name="link" size={17} tone="accent-soft-foreground" />
          <Button.Label>{t('viewPage')}</Button.Label>
        </Button>
      </SettingsPage>
    </>
  );
}
