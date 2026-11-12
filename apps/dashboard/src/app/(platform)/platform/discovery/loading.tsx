import { PanelsSkeleton } from '../../../../shared/skeletons';

/** The shelf, the two merges and the cities: four panels, with no figures above them. */
export default function Loading() {
  return <PanelsSkeleton panels={4} rows={4} />;
}
