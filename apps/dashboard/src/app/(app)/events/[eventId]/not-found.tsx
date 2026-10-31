import { EmptySection } from '../../../../components/shell/empty-section';

export default function EventNotFound() {
  return (
    <EmptySection
      title="Events"
      description="Create events and manage their tickets."
      emptyTitle="We couldn't find that event"
      emptyHint="It may belong to a different organisation. Check the one selected in the sidebar."
    />
  );
}
