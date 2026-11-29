import type { HouseholdInput, HouseholdView } from '@mela/contracts';
import { Notice } from '@mela/native/ui/form-field';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { InviteeFields, useInviteeForm } from '../../shared/family/invitee-form';

const PEOPLE_BY_DEFAULT = 4;

export type HouseholdFormProps = {
  /** The invitation being changed; none for a new one. */
  household?: HouseholdView;
  /** Saves it; a problem to show, or null once it's kept. */
  onSave: (input: HouseholdInput) => Promise<string | null>;
};

/**
 * One invitation (doc 22's P2b, ADR 0015): the household's name, how many it invites, and its
 * mobile or address if the family has them, which is how Mela sends it: to their Mela account
 * when one has proved either, else by email, else by text. With neither, the family sends its link
 * from their own phone.
 */
export function HouseholdForm({ household, onSave }: HouseholdFormProps) {
  const t = useTranslations('family.guests');
  const form = useInviteeForm({
    start: {
      name: household?.name ?? '',
      invited: household?.invited ?? PEOPLE_BY_DEFAULT,
      phone: household?.phone ?? null,
      email: household?.email ?? null,
    },
    t,
    onSave,
  });

  return (
    <View className="gap-5">
      {form.problem !== null && <Notice status="danger" title={form.problem} />}
      <InviteeFields autoFocus={household === undefined} form={form} t={t} />
      <Button isDisabled={form.isSaving} onPress={() => void form.save()} size="lg">
        {household ? t('saveChange') : t('save')}
      </Button>
    </View>
  );
}
