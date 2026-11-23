import { useLocalSearchParams } from 'expo-router';

import { TicketPickerRoute } from '../../../features/checkout/ticket-picker-route';

/** Choosing tickets for an event, a sheet over its page (doc 23's B4). */
export default function TicketsRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  return <TicketPickerRoute slug={slug} />;
}
