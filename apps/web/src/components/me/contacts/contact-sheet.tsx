'use client';

import { toast } from '@heroui/react';
import type { Contact } from '@mela/contracts';
import { FormSheet } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { ContactForm } from './contact-form';

export type ContactSheetProps = { contact?: Contact; onClose: () => void; onSaved: () => void };

/** Adding or changing a contact in a sheet; the page reads itself again once it is saved. */
export function ContactSheet({ contact, onClose, onSaved }: ContactSheetProps) {
  const t = useTranslations('contacts.form');

  return (
    <FormSheet
      title={contact ? t('editTitle', { name: contact.name }) : t('addTitle')}
      onClose={onClose}
    >
      <ContactForm
        contact={contact}
        onSaved={(saved) => {
          toast.success(t('saved', { name: saved.name }));
          onClose();
          onSaved();
        }}
      />
    </FormSheet>
  );
}
