import { languageOf, type OrderTickets } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import { Linking, Platform, Share } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { calendarEntry, mapsUrl, placeOf, ticketsLink } from '../../shared/order-links';
import { useSharePdf } from '../../shared/share-pdf';

/**
 * The four things a buyer does with an order, beside showing it (spec 4.2, decision 867): put it
 * in the calendar, find the way, send it on, and keep its PDFs. The calendar is the phone's own
 * New Event form, which needs no permission on iOS 17 and later or on Android, and saves nothing
 * until the buyer taps Add.
 */
export function useOrderActions(code: string, token: string) {
  const t = useTranslations('order');
  const language = useLocale();
  const { toast } = useToast();
  const pdf = useSharePdf(t('pdfFailed'));
  const path = `/v1/orders/${encodeURIComponent(code)}`;
  const headers = { 'x-order-token': token };

  return {
    isSavingPdf: pdf.isBusy,
    addToCalendar: (order: OrderTickets) => {
      createEventInCalendarAsync(calendarEntry(order, t('calendarNote', { code }))).catch(() => {
        toast.show({ variant: 'danger', label: t('calendarFailed') });
      });
    },
    directions: (order: OrderTickets) => {
      void Linking.openURL(mapsUrl(placeOf(order)));
    },
    share: (order: OrderTickets) => {
      const url = ticketsLink(code, token);

      // A buyer closing the sheet is no error; iOS sends the link as a link, Android in the text.
      Share.share(
        Platform.OS === 'ios'
          ? { message: t('shareText', { event: order.eventName }), url }
          : { message: `${t('shareText', { event: order.eventName })} ${url}` },
        { subject: order.eventName },
      ).catch(() => undefined);
    },
    tickets: () => {
      void pdf.share({
        path: `${path}/tickets.pdf`,
        folder: 'tickets',
        fileName: `${code}.pdf`,
        headers,
      });
    },
    invoice: () => {
      void pdf.share({
        path: `${path}/invoice.pdf?language=${languageOf(language)}`,
        folder: 'invoices',
        fileName: `${code}-invoice.pdf`,
        headers,
      });
    },
  };
}
