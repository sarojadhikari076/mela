import { languageOf, splitReport } from '@mela/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { contactsQuery } from '../../features/account/account-query';
import { accountIssuesQuery, reportAsAccount, reportAsGuest } from '../../features/help/help-api';
import { ReportScreen } from '../../features/help/report-screen';
import { orderTicketsQuery } from '../../features/tickets/tickets-query';
import { CloseButton } from '../../shared/close-button';
import { useOrderToken } from '../../shared/order-token';
import { LinkPageState } from '../../shared/page-frame';
import { useProblemWords } from '../../shared/problem-words';
import { useCurrentSession } from '../../shared/session';

/**
 * Reporting a problem from an order (doc 23's B6), a page over the order. The order's token links
 * the report to it; signed in, the report is the account's and opens at once (decision 1049).
 */
export default function ReportRoute() {
  const t = useTranslations('help');
  const router = useRouter();
  const language = useLocale();
  const queryClient = useQueryClient();
  const words = useProblemWords();
  const { code, token: given } = useLocalSearchParams<{ code: string; token?: string }>();
  const found = useOrderToken(code, given);
  const token = found ?? '';
  const order = useQuery(orderTicketsQuery(code, token));
  const { isSignedIn, user } = useCurrentSession();
  // A proved address, never a mobile account's placeholder (decision 1034).
  const accountEmail =
    useQuery({ ...contactsQuery, enabled: isSignedIn }).data?.find(({ kind }) => kind === 'EMAIL')
      ?.value ?? null;
  const [sentReference, setSentReference] = useState<string | null>(null);
  const close = () => {
    router.back();
  };
  const header = {
    headerLeft: () => <CloseButton label={t('close')} onPress={close} />,
  };

  if (!order.data) {
    return (
      <>
        <Stack.Screen options={{ ...header, title: t('reportTitle') }} />
        <LinkPageState
          icon="ticket"
          onRetry={() => void order.refetch()}
          problem={found === '' ? 'refused' : order.isError ? 'unreachable' : null}
          refusedHint={t('cantReportHint')}
          refusedTitle={t('cantReportTitle')}
          unreachableTitle={t('unreachable')}
        />
      </>
    );
  }

  const placed = order.data;

  return (
    <>
      <Stack.Screen options={{ ...header, title: '' }} />
      <ReportScreen
        accountEmail={accountEmail}
        accountName={user?.name || null}
        isSignedIn={isSignedIn}
        onDone={close}
        onSend={async ({ kind, happened, name, email, phone }) => {
          const body = {
            slug: placed.eventSlug,
            kind,
            ...splitReport(happened),
            name,
            email,
            phone,
            language: languageOf(language),
            orderCode: code,
          };

          if (!isSignedIn) {
            const sent = await reportAsGuest(body, token);

            if (sent.ok && sent.data) {
              setSentReference(sent.data.reference);
            }

            return sent.ok ? null : words(sent);
          }

          const sent = await reportAsAccount(body, token);

          if (!sent.ok || !sent.data) {
            return sent.ok ? t('unreachable') : words(sent);
          }

          await queryClient.invalidateQueries({ queryKey: accountIssuesQuery.queryKey });
          router.replace({
            pathname: '/problem/[reference]',
            params: { reference: sent.data.reference, token: sent.data.token },
          });

          return null;
        }}
        order={placed}
        sentReference={sentReference}
      />
    </>
  );
}
