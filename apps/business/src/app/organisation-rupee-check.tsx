import {
  attempt,
  organizerCheckControllerSave,
  organizerCheckControllerSubmit,
} from '@mela/api-client';
import { organizerCheckSchema, roleCan } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { ErrorState } from '@mela/native/ui/empty-state';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { checkQuery } from '../features/rupee-check/check-calls';
import { CheckScreen } from '../features/rupee-check/check-screen';
import { useAddDocument } from '../features/rupee-check/use-add-document';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';

/**
 * Settings › Organisation › Payments › Identity and bank account (decision 1027): read, saved with
 * the version it was read at, documents picked from Files and sent to private storage, and the
 * whole sent to Mela's staff once nothing is missing.
 */
export default function RupeeCheckRoute() {
  const t = useTranslations('payoutCheck');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const check = useQuery({ ...checkQuery(orgId), enabled: organisation !== null });
  const documents = useAddDocument(orgId);
  const [isSending, setIsSending] = useState(false);
  const reread = () => queryClient.invalidateQueries({ queryKey: checkQuery(orgId).queryKey });

  if (organisation === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      {check.data === undefined ? (
        <SettingsPage>
          {check.isError ? (
            <ErrorState
              onRetry={() => {
                void check.refetch();
              }}
              retry={t('retry')}
              title={t('failed')}
            />
          ) : (
            <RowsSkeleton rows={6} />
          )}
        </SettingsPage>
      ) : (
        <CheckScreen
          canEdit={roleCan(organisation.role, 'write', 'PayoutAccount')}
          check={check.data}
          isSending={isSending}
          onAddDocument={(kind) => {
            void documents.add(kind);
          }}
          onSave={async (body) => {
            const result = await attempt(() =>
              organizerCheckControllerSave({
                client: api,
                path: { orgId },
                body,
                headers: { 'If-Match': String(check.data.version) },
              }),
            );

            if (!result.ok) {
              return { problem: sayProblem(result) };
            }

            const saved = organizerCheckSchema.parse(result.data);

            queryClient.setQueryData(checkQuery(orgId).queryKey, saved);
            toast.show({ variant: 'success', label: t('saved') });

            return { saved };
          }}
          onSend={() => {
            setIsSending(true);
            void attempt(() =>
              organizerCheckControllerSubmit({ client: api, path: { orgId } }),
            ).then(async (result) => {
              setIsSending(false);
              await reread();
              toast.show(
                result.ok
                  ? { variant: 'success', label: t('sent') }
                  : { variant: 'danger', label: sayProblem(result) },
              );
            });
          }}
          timeZone={organisation.timeZone}
          uploading={documents.uploading}
        />
      )}
    </>
  );
}
