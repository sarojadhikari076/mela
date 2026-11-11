import { CalendarXmark } from '@gravity-ui/icons';
import { useTranslations } from 'next-intl';

import { EmptySection } from '../../../shared/shell/empty-section';

export default function EventNotFound() {
  const t = useTranslations('events');

  return (
    <EmptySection
      // Every other empty section carries one, and this is the one a person reaches by accident:
      // a full page of nothing but two sentences reads as a page that failed to load rather than
      // an answer. An event is a calendar thing, and the cross says which answer it is.
      description={t('description')}
      emptyHint={t('notFoundHint')}
      emptyTitle={t('notFoundTitle')}
      icon={CalendarXmark}
      title={t('title')}
    />
  );
}
