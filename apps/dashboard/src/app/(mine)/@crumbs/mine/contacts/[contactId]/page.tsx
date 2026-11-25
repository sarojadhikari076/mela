import { getTranslations } from 'next-intl/server';

import { getContact } from '../../../../../../lib/server/contacts';
import { PageBreadcrumbs } from '../../../../../../shared/shell/page-breadcrumbs';

type ContactCrumbsProps = { params: Promise<{ contactId: string }> };

/** "Contacts › Thapa family". */
export default async function ContactCrumbs({ params }: ContactCrumbsProps) {
  const [detail, t] = await Promise.all([
    getContact((await params).contactId).catch(() => null),
    getTranslations('contacts'),
  ]);

  return (
    <PageBreadcrumbs
      items={[
        { label: t('title'), href: '/mine/contacts' },
        ...(detail ? [{ label: detail.contact.name }] : []),
      ]}
    />
  );
}
