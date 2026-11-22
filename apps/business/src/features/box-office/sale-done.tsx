import type { BoxOfficeSale } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Reveal } from '@mela/native/ui/reveal';
import { Button } from 'heroui-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTranslations } from 'use-intl';

import { usePdfActions } from '../../shared/pdf';

export type SaleDoneProps = {
  sale: BoxOfficeSale;
  onNext: () => void;
  /** Under the tickets: the seller's takings. */
  children?: ReactNode;
};

/** The QR's size on screen: big enough for a buyer's camera across a counter. */
const QR_SIZE = 224;

type SoldProps = { sale: BoxOfficeSale };

/** That it's sold, calmly: a green tick, the order's code, what was taken, and where it went. */
function Sold({ sale }: SoldProps) {
  const t = useTranslations('boxOffice.done');

  return (
    <View accessibilityLiveRegion="polite" className="items-center gap-4 pt-2">
      <IconTile name="checkCircle" size="lg" tone="success" />
      <View className="items-center gap-1.5">
        <Text
          accessibilityRole="header"
          className="text-center text-[28px] font-bold leading-[35px] text-foreground"
        >
          {t('heading', { code: sale.orderCode })}
        </Text>
        <Text className="text-center text-xl font-semibold text-foreground tabular-nums">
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
    </View>
  );
}

/**
 * A finished sale (decision 458): its tickets to show across the counter, each QR black on white
 * whatever the theme; printed through the phone's own printing at receipt width for a thermal
 * printer or A4 for any other; or shared as a PDF, such as into the buyer's WhatsApp. Nothing
 * exists to print before it is sold. The next sale waits under the thumb, where the sale's own
 * button was.
 */
export function SaleDone({ sale, onNext, children }: SaleDoneProps) {
  const t = useTranslations('boxOffice.done');
  const pdf = usePdfActions(t('printProblem'));
  const tickets = (format: 'receipt' | 'a4') => ({
    path: `/v1/orders/${sale.orderCode}/tickets.pdf?format=${format}`,
    folder: 'box-office',
    fileName: `${sale.orderCode}${format === 'receipt' ? '-80mm' : ''}.pdf`,
    headers: { 'x-order-token': sale.orderToken },
  });

  return (
    <View className="flex-1">
      <ScrollView
        contentContainerClassName="px-5 pb-8 pt-4"
        contentInsetAdjustmentBehavior="automatic"
      >
        <Reveal className="gap-7">
          <Sold sale={sale} />
          <View className="gap-3">
            {sale.tickets.map((ticket) => (
              <View
                accessibilityLabel={t('qr', { name: ticket.name, code: ticket.doorCode })}
                accessible
                className="items-center gap-2 self-center rounded-3xl bg-white p-5"
                key={ticket.id}
                style={{ borderCurve: 'continuous' }}
              >
                <SvgXml height={QR_SIZE} width={QR_SIZE} xml={ticket.qrSvg} />
                <Text className="text-sm font-medium text-black">{ticket.name}</Text>
                <Text className="font-mono text-base tracking-widest text-black">
                  {ticket.doorCode}
                </Text>
              </View>
            ))}
          </View>
          <View className="gap-3">
            <View className="flex-row gap-3">
              <Button
                className="flex-1"
                isDisabled={pdf.isBusy}
                onPress={() => void pdf.print(tickets('receipt'))}
                variant="secondary"
              >
                <Icon name="print" size={17} tone="accent-soft-foreground" />
                <Button.Label>{t('printReceipt')}</Button.Label>
              </Button>
              <Button
                className="flex-1"
                isDisabled={pdf.isBusy}
                onPress={() => void pdf.print(tickets('a4'))}
                variant="secondary"
              >
                <Icon name="print" size={17} tone="accent-soft-foreground" />
                <Button.Label>{t('printA4')}</Button.Label>
              </Button>
            </View>
            <Button
              isDisabled={pdf.isBusy}
              onPress={() => void pdf.share(tickets('a4'))}
              variant="secondary"
            >
              <Icon name="share" size={17} tone="accent-soft-foreground" />
              <Button.Label>{t('share')}</Button.Label>
            </Button>
          </View>
          {children}
        </Reveal>
      </ScrollView>
      <View className="bg-background px-5 pb-2 pt-3">
        <Button onPress={onNext} size="lg">
          <Icon name="add" size={18} tone="accent-foreground" />
          <Button.Label>{t('next')}</Button.Label>
        </Button>
      </View>
    </View>
  );
}
