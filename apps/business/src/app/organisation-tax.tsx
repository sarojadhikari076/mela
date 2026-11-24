import {
  attempt,
  organizationsControllerSetVatSettings,
  organizationsControllerVatSettings,
} from '@mela/api-client';
import { includesLine, roleCan, taxRulesFor, vatSettingsSchema } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { ErrorState } from '@mela/native/ui/empty-state';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { TaxForm } from '../features/organisation/tax-form';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';

/**
 * Settings › Organisation › Tax (decision 1026): read, saved on the API, and, for a Nepali organiser
 * selling tickets, the entertainment tax report a row away, as it lives with Money (1014).
 */
export default function OrganisationTaxRoute() {
  const t = useTranslations('orgVat');
  const pages = useTranslations('orgPages');
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const queryKey = ['vat', orgId] as const;
  const vat = useQuery({
    queryKey,
    queryFn: async () => {
      const reply = await organizationsControllerVatSettings({
        client: api,
        path: { orgId },
        throwOnError: true,
      });

      return vatSettingsSchema.parse(reply.data);
    },
    enabled: organisation !== null,
  });

  if (organisation === null) {
    return null;
  }

  const isNepal = taxRulesFor(organisation.currency).country === 'NEPAL';
  const hasEntertainmentTax = isNepal && includesLine(organisation.offers, 'tickets');

  return (
    <>
      <Stack.Screen options={{ title: isNepal ? t('nepal.title') : pages('tax') }} />
      <SettingsPage>
        {vat.data === undefined ? (
          vat.isError ? (
            <ErrorState
              onRetry={() => {
                void vat.refetch();
              }}
              retry={t('retry')}
              title={t('failed')}
            />
          ) : (
            <RowsSkeleton rows={3} />
          )
        ) : (
          <TaxForm
            canEdit={roleCan(organisation.role, 'write', 'VatSettings')}
            currency={organisation.currency}
            onSave={async (body) => {
              const result = await attempt(() =>
                organizationsControllerSetVatSettings({ client: api, path: { orgId }, body }),
              );

              if (!result.ok) {
                return { problem: sayProblem(result) };
              }

              const saved = vatSettingsSchema.parse(result.data);

              queryClient.setQueryData(queryKey, saved);
              toast.show({
                variant: 'success',
                label: isNepal ? t('nepal.saved') : t('saved'),
              });

              return { saved };
            }}
            settings={vat.data}
          />
        )}
        {hasEntertainmentTax && (
          <ListCard look="inset">
            <ListRow
              onPress={() => {
                router.push('/entertainment-tax');
              }}
              title={t('entertainmentTax')}
            />
          </ListCard>
        )}
      </SettingsPage>
    </>
  );
}
