import { useLocalSearchParams } from 'expo-router';

import { ContactPickerRoute } from '../../../features/contacts/contact-picker-route';
import { familyPageGuests } from '../../../shared/family/guests-calls';
import { useFunctionAccess } from '../../../shared/family/use-family';
import { FunctionNotOpen } from '../../../shared/family/with-function';

/** Inviting from the account's contacts to a palace's function (decisions 1112, 1127). */
export default function FunctionFromContactsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const access = useFunctionAccess(id);

  return access === 'found' ? (
    <ContactPickerRoute calls={familyPageGuests(id)} />
  ) : (
    <FunctionNotOpen access={access} retryTo={{ pathname: '/function/[id]', params: { id } }} />
  );
}
