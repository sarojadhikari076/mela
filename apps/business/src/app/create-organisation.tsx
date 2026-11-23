import { attempt, organizationsControllerCreate } from '@mela/api-client';
import { DEFAULT_LANGUAGE, runAuthCallWith } from '@mela/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { useLocale, useTranslations } from 'use-intl';

import { CreateOrganisationForm } from '../features/my-organisations/create-organisation-form';
import { myOrganisationsQuery } from '../features/my-organisations/my-organisations-query';
import { WEB_URL } from '../lib/config';
import { useProblem } from '../shared/problem';
import { api, auth, ME_QUERY } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';
import { useAuthMessages } from '../shared/use-auth-messages';

const PAGE_HOST = new URL(WEB_URL).host;

/**
 * Settings › Organisations › Create organisation (decision 1017): made on the API, made the one the
 * app works in, and the app back at its first page, which now reads as the new organisation's.
 */
export default function CreateOrganisationRoute() {
  const t = useTranslations('createOrganisation');
  const router = useRouter();
  const locale = useLocale();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const messages = useAuthMessages();

  return (
    <SheetPage title={t('heading')}>
      <CreateOrganisationForm
        onCreate={async (values) => {
          const result = await attempt(() =>
            organizationsControllerCreate({ client: api, body: values }),
          );

          if (!result.ok) {
            return result.status === 409 ? { slugTaken: true } : { message: sayProblem(result) };
          }

          const made = result.data;

          if (made === undefined) {
            return { message: t('failed') };
          }

          // Made, it is theirs whether or not the switch lands; the app falls back to the first.
          const problem = await runAuthCallWith(
            () => auth.organization.setActive({ organizationId: made.id }),
            messages,
          );

          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ME_QUERY }),
            queryClient.invalidateQueries({ queryKey: myOrganisationsQuery.queryKey }),
          ]);
          toast.show(
            problem === null
              ? { variant: 'success', label: t('created', { name: made.name }) }
              : { variant: 'warning', label: problem },
          );
          router.dismissTo('/');

          return null;
        }}
        onOpenTerms={(page) => {
          // English at the web's plain addresses, Nepali under `/ne` (decision 440).
          void openURL(`${WEB_URL}${locale === DEFAULT_LANGUAGE ? '' : `/${locale}`}/${page}`);
        }}
        pageHost={PAGE_HOST}
        timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
      />
    </SheetPage>
  );
}
