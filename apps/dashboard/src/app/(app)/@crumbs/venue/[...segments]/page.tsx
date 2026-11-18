import { RouteCrumbs } from '../../../../../shared/shell/route-crumbs';

export type VenueCrumbsProps = { params: Promise<{ segments: string[] }> };

/** "Bookings › Sharma family": a venue page's trail starts at its own section. */
export default async function VenueCrumbs({ params }: VenueCrumbsProps) {
  const { segments } = await params;

  return <RouteCrumbs from={1} segments={['venue', ...segments]} />;
}
