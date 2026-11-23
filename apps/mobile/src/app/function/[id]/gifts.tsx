import { usePull } from '@mela/native/pull';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslations } from 'use-intl';

import { useLedgerActions } from '../../../features/gifts/ledger-actions';
import { useLedgerFile } from '../../../features/gifts/ledger-file';
import { LedgerScreen } from '../../../features/gifts/ledger-screen';
import {
  accountFamilySessionsQuery,
  FamilyCallFailed,
  familyBookingQuery,
  giftLedgerQuery,
} from '../../../shared/family/family-api';
import { NotFresh } from '../../../shared/family/not-fresh';
import {
  FamilyLoading,
  FunctionPage,
  type FunctionPageProps,
} from '../../../shared/family/with-function';

/** The ledger refused a proof older than a day (decision 955). */
const isStale = (error: unknown) =>
  error instanceof FamilyCallFailed && error.code === 'FAMILY_PROOF_NOT_FRESH';

function Ledger({ proof, bookingId }: FunctionPageProps) {
  const t = useTranslations('gifts.ledger');
  const router = useRouter();
  const queryClient = useQueryClient();
  const booking = useQuery(familyBookingQuery(proof, bookingId));
  const ledger = useQuery(giftLedgerQuery(proof, bookingId));
  const pull = usePull(() => Promise.all([booking.refetch(), ledger.refetch()]));
  const download = useLedgerFile();
  const share = () => {
    if (ledger.data) {
      void download(ledger.data.entries, booking.data?.date ?? bookingId);
    }
  };
  const actions = useLedgerActions({ proof, bookingId }, share);
  const hasRenewed = useRef(false);
  const stale = isStale(ledger.error);

  // An account's proof is made afresh whenever it's asked for: ask once, then read again.
  useEffect(() => {
    if (stale && !hasRenewed.current) {
      hasRenewed.current = true;
      void queryClient.invalidateQueries({ queryKey: accountFamilySessionsQuery.queryKey });
    }
  }, [stale, queryClient]);

  if (stale && ledger.data === undefined) {
    return <NotFresh next={`/function/${bookingId}/gifts`} />;
  }

  return (
    <FamilyLoading query={booking}>
      <FamilyLoading
        query={ledger}
        refusedHint={t('notAllowedHint')}
        refusedTitle={t('notAllowed')}
      >
        {booking.data && ledger.data && (
          <LedgerScreen
            booking={booking.data}
            isRefreshing={pull.isRefreshing}
            ledger={ledger.data}
            onDownload={share}
            onErase={actions.erase}
            onOpenEntry={actions.openEntry}
            onOpenGiven={() => {
              router.push({ pathname: '/function/[id]/given', params: { id: bookingId } });
            }}
            onOpenTable={() => {
              router.push({ pathname: '/function/[id]/table', params: { id: bookingId } });
            }}
            onRefresh={pull.onRefresh}
          />
        )}
      </FamilyLoading>
    </FamilyLoading>
  );
}

/** The sagun ledger, for the host and `GIFTS`, on a proof from the last day (decision 955). */
export default function FunctionGiftsRoute() {
  return <FunctionPage page={Ledger} />;
}
