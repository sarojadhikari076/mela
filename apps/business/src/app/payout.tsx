import { attempt, payoutsControllerRequest } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { financeKey, ledgerQuery, payoutCheckQuery } from '../features/finance/finance-query';
import { PayoutForm } from '../features/finance/payout-form';
import { useActiveOrganisation } from '../shared/organisations';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';

/** The owner asks for a payout to the checked bank account, in a page sheet over Money. */
export default function PayoutRoute() {
  const t = useTranslations('finance.bank');
  const router = useRouter();
  const { toast } = useToast();
  const sayProblem = useProblem();
  const queryClient = useQueryClient();
  const { currency } = useLocalSearchParams<{ currency: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const ledger = useQuery({ ...ledgerQuery(organizationId), enabled });
  const check = useQuery({ ...payoutCheckQuery(organizationId), enabled });
  const balance = ledger.data?.currencies.find((position) => position.currency === currency);

  return (
    <FormSheet title={t('askTitle')}>
      {balance && check.data && (
        <PayoutForm
          accountNumberLast4={check.data.accountNumberLast4}
          available={balance.available}
          bankName={check.data.bankName}
          onAsk={async (body) => {
            const result = await attempt(() =>
              payoutsControllerRequest({ client: api, path: { orgId: organizationId }, body }),
            );

            if (!result.ok) {
              return sayProblem(result);
            }

            await queryClient.invalidateQueries({ queryKey: financeKey(organizationId) });
            toast.show({ variant: 'success', label: t('asked') });
            router.back();

            return null;
          }}
        />
      )}
    </FormSheet>
  );
}
