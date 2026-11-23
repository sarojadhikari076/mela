import { emergencyNumberIn, type OrderTickets } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { PageScroll } from '../../shared/page-frame';

import { ReportForm, type ReportFields, type ReportFormProps } from './report-form';

export type ReportScreenProps = {
  order: OrderTickets;
  /** The account's own address, which a signed-in report uses unless the buyer types another. */
  accountEmail: string | null;
  accountName: string | null;
  isSignedIn: boolean;
  /** A report sent signed out: its reference, until the emailed link opens it. */
  sentReference: string | null;
  onSend: ReportFormProps['onSend'];
  onDone: () => void;
};

/** The form's first values: the account's name and address, else those the order was placed with. */
function initialFields({ order, accountEmail, accountName }: ReportScreenProps): ReportFields {
  return {
    kind: null,
    happened: '',
    name: accountName ?? order.firstName,
    email: accountEmail ?? order.email,
    phone: '',
  };
}

/**
 * Reporting a problem to an event's organiser from an order (doc 23's B6): the order is linked,
 * so the team sees whose tickets they are. Signed in, the report opens at once and its replies come
 * as pushes; signed out, the link to follow it is emailed, as on the web.
 */
export function ReportScreen(props: ReportScreenProps) {
  const t = useTranslations('help');
  const { order, sentReference, onDone } = props;

  if (sentReference !== null) {
    return (
      <View className="flex-1 justify-center gap-6 px-5">
        <EmptyState
          description={t('sentBody', { organiser: order.organiserName })}
          icon="send"
          title={t('sentTitle', { reference: sentReference })}
        />
        <Button onPress={onDone} size="lg" variant="secondary">
          {t('done')}
        </Button>
      </View>
    );
  }

  return (
    <PageScroll hasFields>
      <View className="gap-1">
        <Text className="text-sm text-muted">{order.eventName}</Text>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-foreground"
        >
          {t('reportTitle')}
        </Text>
        <Text className="text-base text-muted">
          {t('reportLead', { organiser: order.organiserName, code: order.code })}
        </Text>
      </View>
      <ReportForm
        emergencyNumber={emergencyNumberIn(order.timezone)}
        initial={initialFields(props)}
        isSignedIn={props.isSignedIn}
        onSend={props.onSend}
        organiserName={order.organiserName}
      />
    </PageScroll>
  );
}
