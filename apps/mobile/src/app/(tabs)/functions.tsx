import { dateInNepal } from '@mela/i18n';
import { usePull } from '@mela/native/pull';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl } from 'react-native';

import { FunctionsScreen } from '../../features/functions/functions-screen';
import { InvitationRows } from '../../features/functions/invitation-rows';
import { accountInvitationsQuery } from '../../shared/family/invitations-calls';
import { useFamilyReach } from '../../shared/family/use-family';
import { useInvitations } from '../../shared/family/use-invitations';
import { useHomeFunctions } from '../../shared/family/use-occasions';
import { useCurrentSession } from '../../shared/session';

/** The Functions tab: every function the account reaches (decision 1127), and the ways in. */
export default function FunctionsRoute() {
  const router = useRouter();
  const { isSignedIn } = useCurrentSession();
  const reach = useFamilyReach();
  const home = useHomeFunctions();
  const invitations = useInvitations();
  const queryClient = useQueryClient();
  const pull = usePull(() =>
    Promise.all([
      reach.refetch(),
      home.refetch(),
      queryClient.invalidateQueries({ queryKey: accountInvitationsQuery.queryKey }),
    ]),
  );
  // Read once as the tab opens: what counts as past moves on with a refresh, not every render.
  const [today] = useState(() => dateInNepal(new Date()));

  return (
    <FunctionsScreen
      functions={reach.functions}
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
      isUnreachable={reach.isUnreachable || home.isUnreachable}
      onAddMobile={() => {
        router.push('/function-gate');
      }}
      onContacts={() => {
        router.push('/contacts');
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
      onRetry={() => {
        void Promise.all([reach.refetch(), home.refetch()]);
      }}
      onSignIn={() => {
        router.push('/sign-in');
      }}
      plans={home.functions}
      refreshControl={<RefreshControl onRefresh={pull.onRefresh} refreshing={pull.isRefreshing} />}
      today={today}
    />
  );
}
