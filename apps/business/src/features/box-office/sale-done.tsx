import type { BoxOfficeSale } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTranslations } from 'use-intl';

import { usePdfActions } from '../../shared/pdf';

export type SaleDoneProps = {
  sale: BoxOfficeSale;
  onNext: () => void;
};

/** The QR's size on screen: big enough for a buyer's camera across a counter. */
const QR_SIZE = 224;

/**
 * A finished sale (decision 458): its tickets to show across the counter, each QR black on white
 * whatever the theme; printed through the phone's own printing at receipt width for a thermal
 * printer or A4 for any other; or shared as a PDF, such as into the buyer's WhatsApp. Nothing
 * exists to print before it is sold.
 */
export function SaleDone({ sale, onNext }: SaleDoneProps) {
  const t = useTranslations('boxOffice.done');
  const pdf = usePdfActions(t('printProblem'));
  const tickets = (format: 'receipt' | 'a4') => ({
    path: `/v1/orders/${sale.orderCode}/tickets.pdf?format=${format}`,
    folder: 'box-office',
    fileName: `${sale.orderCode}${format === 'receipt' ? '-80mm' : ''}.pdf`,
    headers: { 'x-order-token': sale.orderToken },
  });

  return (
    <View className="gap-5">
      <View className="items-center gap-1">
        <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
          {t('heading', { code: sale.orderCode })}
        </Text>
        <Text className="text-lg text-foreground tabular-nums">
          {t(`paid.${sale.payment}`, { total: formatMoney(sale.total) })}
        </Text>
        {(sale.isEmailed || sale.isTexted) && (
          <Text className="text-center text-sm text-muted">
            {sale.isEmailed && sale.isTexted
              ? t('sentBoth')
              : sale.isEmailed
                ? t('emailed')
                : t('texted')}
          </Text>
        )}
      </View>
      {sale.tickets.map((ticket) => (
        <View
          accessibilityLabel={t('qr', { name: ticket.name, code: ticket.doorCode })}
          accessible
          className="items-center gap-1 self-center rounded-2xl bg-white p-4"
          key={ticket.id}
        >
          <SvgXml height={QR_SIZE} width={QR_SIZE} xml={ticket.qrSvg} />
          <Text className="text-sm font-medium text-black">{ticket.name}</Text>
          <Text className="font-mono text-base tracking-widest text-black">{ticket.doorCode}</Text>
        </View>
      ))}
      <View className="flex-row gap-3">
        <Button
          className="flex-1"
          isDisabled={pdf.isBusy}
          onPress={() => void pdf.print(tickets('receipt'))}
          variant="secondary"
        >
          {t('printReceipt')}
        </Button>
        <Button
          className="flex-1"
          isDisabled={pdf.isBusy}
          onPress={() => void pdf.print(tickets('a4'))}
          variant="secondary"
        >
          {t('printA4')}
        </Button>
      </View>
      <Button
        isDisabled={pdf.isBusy}
        onPress={() => void pdf.share(tickets('a4'))}
        variant="secondary"
      >
        {t('share')}
      </Button>
      <Button onPress={onNext} size="lg">
        {t('next')}
      </Button>
    </View>
  );
}
