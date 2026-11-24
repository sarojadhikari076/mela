import {
  attempt,
  platformComplaintsControllerAssign,
  platformComplaintsControllerReply,
} from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { ErrorState } from '@mela/native/ui/empty-state';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';

import { ComplaintPage } from '../features/console/complaint-page';
import { CONSOLE_KEY, complaintQuery } from '../features/console/console-queries';
import { useConsoleAction } from '../features/console/use-console-action';
import { useProblem } from '../shared/problem';
import { api, useCurrentSession } from '../shared/session';

/**
 * One complaint (decision 1029): an admin or support replies, takes it or hands it back, and
 * resolves it with a reason the log keeps (decision 501).
 */
export default function ConsoleComplaintRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, account } = useCurrentSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const complaint = useQuery(complaintQuery(id));
  const { start } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';

  /** Says how it went, and reads the console again; null once done, else why not. */
  async function after(result: Awaited<ReturnType<typeof attempt>>, done: string) {
    if (!result.ok) {
      return sayProblem(result);
    }

    await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
    toast.show({ variant: 'success', label: done });

    return null;
  }

  if (complaint.data === undefined) {
    return (
      <>
        <Stack.Screen options={{ title: 'Complaint' }} />
        <SettingsPage>
          {complaint.isError ? (
            <ErrorState
              onRetry={() => {
                void complaint.refetch();
              }}
              retry="Try again"
              title="The complaint couldn’t be read."
            />
          ) : (
            <RowsSkeleton rows={6} />
          )}
        </SettingsPage>
      </>
    );
  }

  const { reference, assigneeId } = complaint.data;
  const isMine = assigneeId !== null && assigneeId === account?.userId;

  return (
    <>
      <Stack.Screen options={{ title: 'Complaint' }} />
      <ComplaintPage
        complaint={complaint.data}
        isMine={isMine}
        onAssign={
          isAdmin
            ? () => {
                void attempt(() =>
                  platformComplaintsControllerAssign({
                    client: api,
                    path: { id },
                    body: { isMine: !isMine },
                  }),
                )
                  .then((result) =>
                    after(
                      result,
                      isMine ? `${reference} is back in the queue` : `${reference} is yours`,
                    ),
                  )
                  .then((problem) => {
                    if (problem !== null) {
                      toast.show({ variant: 'danger', label: problem });
                    }
                  });
              }
            : undefined
        }
        onReply={
          isAdmin
            ? async (body) =>
                after(
                  await attempt(() =>
                    platformComplaintsControllerReply({
                      client: api,
                      path: { id },
                      body: { body },
                    }),
                  ),
                  'Reply sent',
                )
            : undefined
        }
        onResolve={
          isAdmin
            ? () => {
                start('complaintResolve', { id, subject: reference });
              }
            : undefined
        }
      />
    </>
  );
}
