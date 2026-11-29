import { useLocalSearchParams } from 'expo-router';

import { ContactSheet } from '../../features/contacts/contact-sheet';

/** Changing a contact, a fitted sheet over the contacts (ADR 0015). */
export default function ContactRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <ContactSheet contactId={id} />;
}
