import type {
  BoxOfficeEvent,
  BoxOfficeReport,
  BoxOfficeSale,
  BoxOfficeSaleInputValues,
} from '@mela/contracts';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { SaleDone } from './sale-done';
import { SaleForm } from './sale-form';
import { TakingsCard } from './takings-card';

export type SellScreenProps = {
  event: BoxOfficeEvent;
  isOnline: boolean;
  takings: BoxOfficeReport | undefined;
  userId: string;
  /** The sale, or why it wasn't made, in the seller's words. */
  onSell: (sale: BoxOfficeSaleInputValues) => Promise<BoxOfficeSale | string>;
  /** Makes each sale's key; a test passes its own. */
  makeKey?: () => string;
};

/**
 * One event's box office (doc 23's M4): a sale, its tickets once it's made, and this seller's
 * takings under both. A new form for each sale, so each has its own key (decision 456).
 */
export function SellScreen({ event, isOnline, takings, userId, onSell, makeKey }: SellScreenProps) {
  const [done, setDone] = useState<BoxOfficeSale | null>(null);
  const [sales, setSales] = useState(0);
  const takingsCard = <TakingsCard report={takings} userId={userId} />;

  return (
    <Screen edges={BELOW_HEADER}>
      {done ? (
        <ScrollView
          contentContainerClassName="gap-5 p-6"
          contentInsetAdjustmentBehavior="automatic"
        >
          <SaleDone
            onNext={() => {
              setDone(null);
            }}
            sale={done}
          />
          {takingsCard}
        </ScrollView>
      ) : (
        <SaleForm
          event={event}
          isOnline={isOnline}
          key={sales}
          makeKey={makeKey}
          onSell={async (input) => {
            const answer = await onSell(input);

            if (typeof answer === 'string') {
              return answer;
            }

            setDone(answer);
            setSales((count) => count + 1);

            return null;
          }}
        >
          {takingsCard}
        </SaleForm>
      )}
    </Screen>
  );
}
