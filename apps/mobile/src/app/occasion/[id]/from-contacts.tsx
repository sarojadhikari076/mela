import { useLocalSearchParams } from 'expo-router';

import { ContactPickerRoute } from '../../../features/contacts/contact-picker-route';
import { functionGuests } from '../../../shared/family/guests-calls';
import { useAccessIn } from '../../../shared/family/use-family';
import { useHomeFunctions } from '../../../shared/family/use-occasions';
import { FunctionNotOpen } from '../../../shared/family/with-function';

/** Inviting from the account's contacts to a function planned on Mela (decision 1127). */
export default function OccasionFromContactsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const access = useAccessIn(useHomeFunctions(), id);

  return access === 'found' ? (
    <ContactPickerRoute calls={functionGuests(id)} />
  ) : (
    <FunctionNotOpen access={access} retryTo={{ pathname: '/occasion/[id]', params: { id } }} />
  );
}
