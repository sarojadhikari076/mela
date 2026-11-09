import { CalendarXmark } from '@gravity-ui/icons';

import { EmptySection } from '../../../shared/shell/empty-section';

export default function EventNotFound() {
  return (
    <EmptySection
      // Every other empty section carries one, and this is the one a person reaches by accident:
      // a full page of nothing but two sentences reads as a page that failed to load rather than
      // an answer. An event is a calendar thing, and the cross says which answer it is.
      description="Create events and manage their tickets."
      emptyHint="It may belong to a different organisation. Check the one selected in the sidebar."
      emptyTitle="We couldn't find that event"
      icon={CalendarXmark}
      title="Events"
    />
  );
}
