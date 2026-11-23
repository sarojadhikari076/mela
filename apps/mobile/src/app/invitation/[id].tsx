import { usePull } from '@mela/native/pull';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { RefreshControl } from 'react-native';

import {
  answerInvitation,
  invitationKey,
  invitationQuery,
} from '../../features/invitation/invitation-query';
import { InvitationScreen } from '../../features/invitation/invitation-screen';
import { failureOf } from '../../shared/family/family-api';
import { forgetInvitation, keepInvitation } from '../../shared/kept-invitations';
import { useProblemWords } from '../../shared/problem-words';

/**
 * A household's invitation, by the key its link handed over. Once it opens it's kept on the
 * phone and listed under Functions, so the household finds it, and its pass, without the link.
 */
export default function InvitationRoute() {
  const { id, token = '' } = useLocalSearchParams<{ id: string; token?: string }>();
  const queryClient = useQueryClient();
  const problemWords = useProblemWords();
  const invitation = useQuery(invitationQuery(id, token));
  const pull = usePull(invitation.refetch);
  const isRefused =
    token === '' || (invitation.isError && failureOf(invitation.error) !== 'unreachable');
  const { data } = invitation;

  useEffect(() => {
    if (data) {
      keepInvitation({
        householdId: id,
        token,
        householdName: data.householdName,
        familyName: data.familyName,
        date: data.date,
      });
    } else if (isRefused && token !== '') {
      // Taken back by the family, or a link that never worked: nothing to keep.
      forgetInvitation(id);
    }
  }, [data, id, token, isRefused]);

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <InvitationScreen
        invitation={data}
        onAnswer={async (count) => {
          const answer = await answerInvitation(id, token, count);

          if ('refused' in answer) {
            return problemWords(answer.refused);
          }

          queryClient.setQueryData(invitationKey(id), answer.invitation);

          return null;
        }}
        onRetry={() => {
          void invitation.refetch();
        }}
        problem={isRefused ? 'refused' : invitation.isError ? 'unreachable' : null}
        refreshControl={
          <RefreshControl onRefresh={pull.onRefresh} refreshing={pull.isRefreshing} />
        }
      />
    </>
  );
}
