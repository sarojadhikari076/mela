'use client';

import { toast } from '@heroui/react';
import type { Contact } from '@mela/contracts';
import { FormSheet } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { ContactForm } from './contact-form';

export type ContactSheetProps = { contact?: Contact; onClose: () => void };

/** Adding or changing a contact in a sheet, the page read again once it is saved. */
export function ContactSheet({ contact, onClose }: ContactSheetProps) {
  const t = useTranslations('contacts.form');
  const router = useRouter();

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
          router.refresh();
        }}
      />
    </FormSheet>
  );
}
