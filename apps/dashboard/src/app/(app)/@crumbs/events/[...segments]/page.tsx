import { RouteCrumbs } from '../../../../../components/shell/route-crumbs';

export default async function EventCrumbs({ params }: { params: Promise<{ segments: string[] }> }) {
  const { segments } = await params;

  return <RouteCrumbs segments={['events', ...segments]} />;
}
