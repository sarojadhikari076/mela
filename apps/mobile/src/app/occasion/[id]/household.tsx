import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from 'use-intl';

import { HouseholdSaver } from '../../../features/family/household-saver';
import { useOccasionWords } from '../../../features/occasion/occasion-words';
import { functionGuests } from '../../../shared/family/guests-calls';
import { OccasionSheet, type OccasionSheetArgs } from '../../../shared/family/occasion-sheet';
import { occasionQuery } from '../../../shared/family/occasions-api';

type HouseholdProps = OccasionSheetArgs & { householdId?: string };

/** The form, once the number that opens the function is known. */
function Household({ proof, occasionId, householdId }: HouseholdProps) {
  const t = useTranslations('family.guests');
  const words = useOccasionWords();
  const occasion = useQuery(occasionQuery(proof, occasionId));

  return (
    <HouseholdSaver
      calls={functionGuests(proof, occasionId)}
      householdId={householdId}
      shareText={(link) =>
        t('shareFunctionText', { function: occasion.data ? words.name(occasion.data) : '', link })
      }
    />
  );
}

/**
 * Inviting a household to a function no venue booked, or changing an invitation, as a fitted
 * sheet over its guests (decision 1121). Its link goes out from this phone the moment it's saved.
 */
export default function OccasionHouseholdRoute() {
  const t = useTranslations('family.guests');
  const { householdId } = useLocalSearchParams<{ householdId?: string }>();

  return (
    <OccasionSheet title={householdId === undefined ? t('formAdd') : t('formChange')}>
      {(args) => <Household {...args} householdId={householdId} />}
    </OccasionSheet>
  );
}
