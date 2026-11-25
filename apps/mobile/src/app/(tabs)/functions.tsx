import { dateInNepal } from '@mela/i18n';
import { confirm } from '@mela/native/action-menu';
import { usePull } from '@mela/native/pull';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl } from 'react-native';
import { useTranslations } from 'use-intl';

import { FunctionsScreen } from '../../features/functions/functions-screen';
import { InvitationRows } from '../../features/functions/invitation-rows';
import { familyKeys } from '../../shared/family/family-api';
import { forgetFamilyProofs, useKeptFamilyProofs } from '../../shared/family/kept-proofs';
import { useFamilyReach } from '../../shared/family/use-family';
import { useHomeFunctions } from '../../shared/family/use-occasions';
import { useKeptInvitations } from '../../shared/kept-invitations';
import { useCurrentSession } from '../../shared/session';

/** The Functions tab: every function the phone's numbers reach, and the ways in. */
export default function FunctionsRoute() {
  const router = useRouter();
  const t = useTranslations('functions');
  const words = useTranslations('common');
  const queryClient = useQueryClient();
  const { isSignedIn } = useCurrentSession();
  const reach = useFamilyReach();
  const home = useHomeFunctions();
  const kept = useKeptFamilyProofs();
  const invitations = useKeptInvitations();
  const pull = usePull(async () => {
    await queryClient.invalidateQueries({ queryKey: ['account', 'family-sessions'] });
    await Promise.all([
      reach.refetch(),
      queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] === 'family' && queryKey[2] === 'occasions',
      }),
    ]);
  });
  // Read once as the tab opens: what counts as past moves on with a refresh, not every render.
  const [today] = useState(() => dateInNepal(new Date()));

  return (
    <FunctionsScreen
      functions={reach.functions}
      hasKeptProofs={kept.length > 0}
      invitations={
        invitations.length > 0 ? (
          <InvitationRows
            invitations={invitations}
            onOpen={({ householdId, token }) => {
              router.push({ pathname: '/invitation/[id]', params: { id: householdId, token } });
            }}
          />
        ) : undefined
      }
      isReading={reach.isReading || home.isReading}
      isSignedIn={isSignedIn}
      isUnreachable={reach.isUnreachable}
      onAddMobile={() => {
        router.push({ pathname: '/function-gate', params: {} });
      }}
      onForget={() => {
        confirm({
          title: t('forgetTitle'),
          message: t('forgetBody'),
          yes: t('forgetYes'),
          no: words('cancel'),
          onYes: () => {
            for (const { phone } of kept) {
              queryClient.removeQueries({ queryKey: familyKeys.ofPhone(phone) });
            }

            forgetFamilyProofs();
          },
        });
      }}
      onOpen={({ id }) => {
        router.push({ pathname: '/function/[id]', params: { id } });
      }}
      onOpenPlan={({ id }) => {
        router.push({ pathname: '/occasion/[id]', params: { id } });
      }}
      onPlan={() => {
        router.push('/occasion/new');
      }}
      onProve={() => {
        router.push({ pathname: '/function-gate', params: {} });
      }}
      onRetry={() => {
        void reach.refetch();
      }}
      plans={home.functions}
      onSignIn={() => {
        router.push('/sign-in');
      }}
      refreshControl={<RefreshControl onRefresh={pull.onRefresh} refreshing={pull.isRefreshing} />}
      today={today}
    />
  );
}
