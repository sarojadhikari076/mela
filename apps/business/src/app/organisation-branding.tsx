import { attempt, organizationsControllerUpdate } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useTranslations } from 'use-intl';

import { BrandingScreen } from '../features/organisation/branding-screen';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api, ME_QUERY } from '../shared/session';

/** Settings › Organisation › Branding (decision 1021): saved on the API, the account read again. */
export default function OrganisationBrandingRoute() {
  const t = useTranslations('orgBrand');
  const pages = useTranslations('orgPages');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { organisation } = useActiveOrganisation();

  if (organisation === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: pages('branding') }} />
      <BrandingScreen
        brandColor={organisation.brandColor}
        onSave={async (brandColor) => {
          const result = await attempt(() =>
            organizationsControllerUpdate({
              client: api,
              path: { orgId: organisation.id },
              body: { brandColor },
            }),
          );

          if (!result.ok) {
            return sayProblem(result);
          }

          await queryClient.invalidateQueries({ queryKey: ME_QUERY });
          toast.show({
            variant: 'success',
            label: t('saved', { colour: t(`colours.${brandColor}`) }),
          });

          return null;
        }}
      />
    </>
  );
}
