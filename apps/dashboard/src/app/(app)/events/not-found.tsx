import { CalendarXmark } from '@gravity-ui/icons';
import { useTranslations } from 'next-intl';

import { ButtonLink } from '../../../shared/button-link';
import { EmptySection } from '../../../shared/shell/empty-section';

/** Reached by accident, usually from another organisation's link, so it offers the way back. */
export default function EventNotFound() {
  const t = useTranslations('events');

  return (
    <EmptySection
      action={<ButtonLink href="/events">{t('allEvents')}</ButtonLink>}
      emptyHint={t('notFoundHint')}
      emptyTitle={t('notFoundTitle')}
      icon={CalendarXmark}
      title={t('title')}
    />
  );
}
