import { attempt, platformPayoutsControllerExport } from '@mela/api-client';
import { BANK_PAYOUT_STATUSES, type BankPayoutStatus, type PlatformPayout } from '@mela/contracts';
import { formatDate, formatMoney, PAYOUT_STATUS_LABELS } from '@mela/i18n';
import { confirm, showMenu } from '@mela/native/action-menu';
import { usePull } from '@mela/native/pull';
import { useToast } from '@mela/native/toast';
import { Icon } from '@mela/native/ui/icon';
import { PagedList } from '@mela/native/ui/paged-list';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import type { ConsoleAction } from '../features/console/console-actions';
import { PayoutLine, countWords } from '../features/console/console-lists';
import { CONSOLE_KEY, payoutsQuery } from '../features/console/console-queries';
import { useConsoleAction } from '../features/console/use-console-action';
import { Choice } from '../shared/choice';
import { shareCsvText } from '../shared/pdf';
import { useProblem } from '../shared/problem';
import { api, useCurrentSession } from '../shared/session';

/** What an admin can do next with one payout, by where it is (decision 466). */
const NEXT: Record<BankPayoutStatus, readonly ConsoleAction[]> = {
  REQUESTED: ['payoutApprove', 'payoutCancel'],
  APPROVED: ['payoutCancel'],
  SENT: ['payoutPaid', 'payoutFailed'],
  PAID: [],
  FAILED: [],
  CANCELLED: [],
};

/** The bank's bulk file holds at most this many (the API's own limit). */
const MOST_IN_A_FILE = 200;

/**
 * The bank's bulk transfer file for the approved payouts shown, with full account numbers, made
 * once: those in it are marked sent, and the platform log says who made it (decision 466). It
 * goes to the share sheet, to save in Files or send to the bank's portal.
 */
function useBankFile() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const [isBusy, setIsBusy] = useState(false);

  async function make(payoutIds: string[]) {
    setIsBusy(true);

    const result = await attempt(() =>
      platformPayoutsControllerExport({ client: api, body: { payoutIds }, parseAs: 'text' }),
    );

    setIsBusy(false);

    if (!result.ok) {
      toast.show({ variant: 'danger', label: sayProblem(result) });
      return;
    }

    await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
    toast.show({ variant: 'success', label: `${String(payoutIds.length)} marked sent` });
    await shareCsvText(String(result.data), {
      folder: 'payouts',
      fileName: `mela payouts ${formatDate(new Date())}.csv`,
    });
  }

  return {
    isBusy,
    ask: (payoutIds: string[]) => {
      confirm({
        title: `Make the bank file for ${String(payoutIds.length)}?`,
        message:
          'Each payout in it is marked sent, and the file holds full account numbers. Upload it to the bank, then mark each paid.',
        yes: 'Make the file',
        no: 'Not now',
        isDestructive: false,
        onYes: () => {
          void make(payoutIds);
        },
      });
    },
  };
}

/**
 * Payouts to organisers' banks (decision 1029), the dashboard's on a phone: one state at a time,
 * longest waiting first. An admin approves what owners asked for, makes the bank file for the
 * approved ones, then marks each paid with the bank's reference, or not paid.
 */
export default function ConsolePayoutsRoute() {
  const { user } = useCurrentSession();
  const [status, setStatus] = useState<BankPayoutStatus>('REQUESTED');
  const payouts = useInfiniteQuery(payoutsQuery(status));
  const pull = usePull(payouts.refetch);
  const { item } = useConsoleAction();
  const bankFile = useBankFile();
  const isAdmin = user?.platformRole === 'ADMIN';
  const rows = payouts.data?.pages.flatMap(({ items }) => items);
  const approvedIds = (rows ?? []).slice(0, MOST_IN_A_FILE).map(({ id }) => id);
  const subjectOf = (payout: PlatformPayout) =>
    `${formatMoney(payout.amount)} to ${payout.organization.name}`;

  return (
    <>
      <Stack.Screen options={{ title: 'Payouts' }} />
      <PagedList
        emptyIcon="payout"
        failed={payouts.isError}
        hasMore={payouts.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => {
          if (!payouts.isFetchingNextPage) {
            void payouts.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void payouts.refetch();
        }}
        render={(payout) => (
          <PayoutLine
            onOpen={(chosen) => {
              showMenu({
                title: subjectOf(chosen),
                message: [
                  `${chosen.accountName}, ${chosen.bankName}, ${chosen.bankBranch}, ••${chosen.accountNumberLast4}`,
                  `Asked for by ${chosen.requestedByName}`,
                  chosen.bankReference === null ? null : `Bank reference ${chosen.bankReference}`,
                  chosen.failureReason,
                ]
                  .filter((line) => line !== null)
                  .join('\n'),
                cancel: 'Close',
                actions: isAdmin
                  ? NEXT[chosen.status].map((action) =>
                      item(action, { id: chosen.id, subject: subjectOf(chosen) }),
                    )
                  : [],
              });
            }}
            payout={payout}
          />
        )}
        rows={rows}
        summary={countWords(payouts.data?.pages[0], 'payout', 'payouts')}
        top={
          <View className="gap-4">
            <Choice
              label="Show"
              onChange={setStatus}
              options={BANK_PAYOUT_STATUSES.map((value) => ({
                value,
                label: PAYOUT_STATUS_LABELS[value],
              }))}
              value={status}
            />
            {isAdmin && status === 'APPROVED' && approvedIds.length > 0 && (
              <Button
                isDisabled={bankFile.isBusy}
                onPress={() => {
                  bankFile.ask(approvedIds);
                }}
              >
                <Icon name="share" size={16} tone="accent-foreground" />
                <Button.Label>{`Make the bank file (${String(approvedIds.length)})`}</Button.Label>
              </Button>
            )}
          </View>
        }
        words={{
          emptyTitle: `Nothing ${PAYOUT_STATUS_LABELS[status].toLowerCase()}`,
          emptyHint:
            status === 'REQUESTED'
              ? 'What owners ask to be paid waits here for approval.'
              : 'Try another state.',
          failed: 'The payouts couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
