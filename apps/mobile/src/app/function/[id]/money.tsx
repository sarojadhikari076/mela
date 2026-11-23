import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useTranslations } from 'use-intl';

import { MoneyScreen } from '../../../features/family/money-screen';
import { screenForMelaLink } from '../../../lib/link';
import { familyBookingQuery } from '../../../shared/family/family-api';
import {
  FamilyLoading,
  FamilyRefused,
  FunctionPage,
  type FunctionPageProps,
} from '../../../shared/family/with-function';

function Money({ proof, bookingId }: FunctionPageProps) {
  const router = useRouter();
  const t = useTranslations('family.money');
  const booking = useQuery(familyBookingQuery(proof, bookingId));
  const { data } = booking;

  return (
    <FamilyLoading query={booking}>
      {data && data.money !== null ? (
        <MoneyScreen
          booking={{ ...data, money: data.money }}
          onOpenReceipt={({ link }) => {
            const screen = screenForMelaLink(link);

            if (screen !== null) {
              router.push(screen as Href);
            }
          }}
        />
      ) : (
        <FamilyRefused hint={t('hiddenHint')} title={t('hidden')} />
      )}
    </FamilyLoading>
  );
}

/** A function's payments: the schedule and every receipt, for the host and `MONEY`. */
export default function FunctionMoneyRoute() {
  return <FunctionPage page={Money} />;
}
