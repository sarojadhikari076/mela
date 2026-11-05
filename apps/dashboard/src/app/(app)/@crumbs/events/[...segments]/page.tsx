import { RouteCrumbs } from '../../../../../shared/shell/route-crumbs';

export type EventCrumbsProps = { params: Promise<{ segments: string[] }> };

export default async function EventCrumbs({ params }: EventCrumbsProps) {
  const { segments } = await params;

  return <RouteCrumbs segments={['events', ...segments]} />;
}
