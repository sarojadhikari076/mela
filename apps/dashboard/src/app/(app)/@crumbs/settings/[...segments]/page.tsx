import { RouteCrumbs } from '../../../../../shared/shell/route-crumbs';

export type SettingsPageCrumbsProps = { params: Promise<{ segments: string[] }> };

/** "Settings › Branding": each settings page under the area (decision 841). */
export default async function SettingsPageCrumbs({ params }: SettingsPageCrumbsProps) {
  const { segments } = await params;

  return <RouteCrumbs segments={['settings', ...segments]} />;
}
