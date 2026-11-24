import { attempt, familyGuestsControllerAdd, familyGuestsControllerChange } from '@mela/api-client';
import { householdSchema, type HouseholdInput } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { HouseholdForm } from '../../../features/family/household-form';
import {
  familyBookingQuery,
  familyGuestsQuery,
  familyHeaders,
  familyKeys,
} from '../../../shared/family/family-api';
import { FunctionSheet, type FunctionPageProps } from '../../../shared/family/with-function';
import { useProblemWords } from '../../../shared/problem-words';
import { api } from '../../../shared/session';

type HouseholdProps = FunctionPageProps & { householdId?: string };

/** The form, once the number that opens the function is known. */
function Household({ proof, bookingId, householdId }: HouseholdProps) {
  const t = useTranslations('family.guests');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const problemWords = useProblemWords();
  const booking = useQuery(familyBookingQuery(proof, bookingId));
  const guests = useQuery({
    ...familyGuestsQuery(proof, bookingId),
    enabled: householdId !== undefined,
  });
  const household = guests.data?.households.find(({ id }) => id === householdId);
  const headers = familyHeaders(proof.token);

  if (householdId !== undefined && household === undefined) {
    return null;
  }

  const save = async (body: HouseholdInput) => {
    const result = await attempt(() =>
      household
        ? familyGuestsControllerChange({
            client: api,
            path: { bookingId, householdId: household.id },
            headers,
            body,
          })
        : familyGuestsControllerAdd({ client: api, path: { bookingId }, headers, body }),
    );

    if (!result.ok) {
      return problemWords(result);
    }

    const saved = householdSchema.parse(result.data);

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: familyKeys.guests(proof.phone, bookingId) }),
      queryClient.invalidateQueries({ queryKey: familyKeys.booking(proof.phone, bookingId) }),
    ]);

    if (household === undefined) {
      // Straight on to sending them their link, from this phone, as the web's list offers it.
      await Share.share({
        message: t('shareText', { family: booking.data?.familyName ?? '', link: saved.link }),
      });
    }

    toast.show({
      variant: 'success',
      label: household ? t('saved') : t('added', { name: saved.name }),
    });
    router.back();

    return null;
  };

  return <HouseholdForm household={household} onSave={save} />;
}

/**
 * Inviting a household, or changing an invitation, as a fitted sheet over the guests (doc 22's
 * P2b). A new household's link goes out from this phone the moment it's saved.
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
