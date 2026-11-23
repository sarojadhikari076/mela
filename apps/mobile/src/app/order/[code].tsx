import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { useTranslations } from 'use-intl';

import { OrderScreen } from '../../features/tickets/order-screen';
import { OrderRefused, orderTicketsQuery } from '../../features/tickets/tickets-query';
import { useSharePdf } from '../../shared/share-pdf';

/** Directions in the phone's own maps: Apple Maps on an iPhone, Google Maps on Android. */
function mapsUrl(place: string): string {
  const query = encodeURIComponent(place);

  return Platform.OS === 'ios'
    ? `https://maps.apple.com/?q=${query}`
    : `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/** An order's tickets, opened by the token the account or a link handed over. */
export default function OrderRoute() {
  const t = useTranslations('order');
  const { code, token = '' } = useLocalSearchParams<{ code: string; token?: string }>();
  const order = useQuery(orderTicketsQuery(code, token));
  const pdf = useSharePdf(t('pdfFailed'));
  const refused = order.error instanceof OrderRefused || token === '';

  return (
    <>
      {/* The page's own large title names the event; the bar keeps only the way back. */}
      <Stack.Screen options={{ title: '' }} />
      <OrderScreen
        isSavingPdf={pdf.isBusy}
        onDirections={() => {
          if (order.data) {
            const { venueName, venueAddress, city } = order.data;

            void Linking.openURL(
              mapsUrl([venueName, venueAddress, city].filter(Boolean).join(', ')),
            );
          }
        }}
        onPdf={() => {
          void pdf.share({
            path: `/v1/orders/${encodeURIComponent(code)}/tickets.pdf`,
            folder: 'tickets',
            fileName: `${code}.pdf`,
            headers: { 'x-order-token': token },
          });
        }}
        onRetry={() => {
          void order.refetch();
        }}
        order={order.data}
        problem={refused ? 'refused' : order.isError ? 'unreachable' : null}
      />
    </>
  );
}
