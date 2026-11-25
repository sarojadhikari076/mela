import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { HouseholdSaver } from '../../../features/family/household-saver';
import { familyBookingQuery } from '../../../shared/family/family-api';
import { familyPageGuests } from '../../../shared/family/guests-calls';
import { FunctionSheet, type FunctionPageProps } from '../../../shared/family/with-function';

type HouseholdProps = FunctionPageProps & { householdId?: string };

/** The form, once the number that opens the function is known. */
function Household({ proof, bookingId, householdId }: HouseholdProps) {
  const t = useTranslations('family.guests');
  const booking = useQuery(familyBookingQuery(proof, bookingId));

  return (
    <HouseholdSaver
      calls={familyPageGuests(proof, bookingId)}
      householdId={householdId}
      shareText={(link) => t('shareText', { family: booking.data?.familyName ?? '', link })}
    />
  );
}

/**
 * Inviting a household, or changing an invitation, as a fitted sheet over a palace booking's
 * guests (doc 22's P2b). A new household's link goes out from this phone the moment it's saved.
 */
export default function HouseholdRoute() {
  const t = useTranslations('family.guests');
  const { householdId } = useLocalSearchParams<{ householdId?: string }>();

  return (
    <FunctionSheet title={householdId === undefined ? t('formAdd') : t('formChange')}>
      {(args) => <Household {...args} householdId={householdId} />}
    </FunctionSheet>
  );
}
