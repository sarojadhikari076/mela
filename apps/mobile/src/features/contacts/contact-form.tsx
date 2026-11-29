import { MAX_CONTACT_TAGS, type Contact, type ContactInput } from '@mela/contracts';
import { Notice } from '@mela/native/ui/form-field';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { InviteeFields, useInviteeForm } from '../../shared/family/invitee-form';

import { TagPicker } from './tag-picker';

const PEOPLE_BY_DEFAULT = 2;

export type ContactFormProps = {
  /** The contact being changed; none for a new one. */
  contact?: Contact;
  /** Every tag the account uses, to pick from. */
  tags: readonly string[];
  /** Saves it; a problem to show, or null once it's kept. */
  onSave: (input: ContactInput) => Promise<string | null>;
};

/**
 * One contact (decision 1126, ADR 0015): a name, how many it usually invites, its mobile and its
 * address if the family has them, which is how Mela reaches them, and the account's own tags.
 */
export function ContactForm({ contact, tags, onSave }: ContactFormProps) {
  const t = useTranslations('contacts');
  const [chosen, setChosen] = useState<string[]>([...(contact?.tags ?? [])]);
  const form = useInviteeForm({
    start: {
      name: contact?.name ?? '',
      invited: contact?.invited ?? PEOPLE_BY_DEFAULT,
      phone: contact?.phone ?? null,
      email: contact?.email ?? null,
    },
    t,
    onSave: (input) => onSave({ ...input, tags: chosen }),
  });

  return (
    <View className="gap-5">
      {form.problem !== null && <Notice status="danger" title={form.problem} />}
      <InviteeFields autoFocus={contact === undefined} form={form} t={t} />
      <TagPicker chosen={chosen} known={tags} most={MAX_CONTACT_TAGS} onChange={setChosen} />
      <Button isDisabled={form.isSaving} onPress={() => void form.save()} size="lg">
        {t('save')}
      </Button>
    </View>
  );
}
