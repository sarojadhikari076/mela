import { RowsPanel } from '../skeletons';

export type SettingsPageSkeletonProps = { rows?: number };

/**
 * A settings page's card while it loads, under the layout's title and sub-navigation, which stay
 * put (decision 841). Each page's `loading.tsx` names its own number of rows.
 */
export function SettingsPageSkeleton({ rows = 5 }: SettingsPageSkeletonProps) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <RowsPanel rows={rows} />
    </div>
  );
}
