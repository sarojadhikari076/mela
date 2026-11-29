import type { ContactInput } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { FormSheet } from '@mela/native/ui/form-sheet';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { addContact, addressBookQuery, changeContact } from '../../shared/contacts-calls';
import { useProblemWords } from '../../shared/problem-words';

import { ContactForm } from './contact-form';

type ContactSheetProps = { contactId?: string };

/**
 * Adding a contact, or changing one, as a fitted sheet over the contacts (ADR 0015). Saved, the
 * list is read again and the sheet closes on it.
 */
export function ContactSheet({ contactId }: ContactSheetProps) {
  const t = useTranslations('contacts');
  const common = useTranslations('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const problemWords = useProblemWords();
  const { toast } = useToast();
  const list = useQuery(addressBookQuery);
  const contact = list.data?.contacts.find(({ id }) => id === contactId);

  const save = async (input: ContactInput): Promise<string | null> => {
    const result = contactId ? await changeContact(contactId, input) : await addContact(input);

    if (!result.ok) {
      return problemWords(result);
    }

    await queryClient.invalidateQueries({ queryKey: addressBookQuery.queryKey });
    toast.show({ variant: 'success', label: t('saved') });
    router.back();

    return null;
  };

  return (
    <FormSheet
      closeLabel={common('cancel')}
      onClose={() => {
        router.back();
      }}
      title={contactId ? t('formChange') : t('formAdd')}
    >
      {/* A contact being changed waits for the list, so the form opens with what it holds. */}
      {(contactId === undefined || contact !== undefined) && (
        <ContactForm contact={contact} onSave={save} tags={list.data?.tags ?? []} />
      )}
    </FormSheet>
  );
}
