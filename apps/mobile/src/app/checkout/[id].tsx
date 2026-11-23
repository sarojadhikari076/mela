import { useLocalSearchParams } from 'expo-router';

import { CheckoutRoute } from '../../features/checkout/checkout-route';

/** A checkout this phone holds, from its tickets through to paying (doc 23's B4). */
export default function CheckoutPage() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <CheckoutRoute id={id} />;
}
