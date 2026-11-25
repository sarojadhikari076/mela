import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ContactView } from '../../../../../components/contacts/contact-view';
import { getContact } from '../../../../../lib/server/contacts';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('contacts');

  return { title: `${t('title')} · Mela` };
}

type ContactPageProps = { params: Promise<{ contactId: string }> };

/** One contact and the functions it was invited to; another account's is a 404 (decision 1126). */
export default async function ContactPage({ params }: ContactPageProps) {
  const detail = await getContact((await params).contactId);

  if (!detail) {
    notFound();
  }

  return <ContactView detail={detail} />;
}
