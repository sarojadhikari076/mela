import { RouteCrumbs } from '../../../../../shared/shell/route-crumbs';

export type AccountPageCrumbsProps = { params: Promise<{ segments: string[] }> };

/** "Account › Security": each of the person's own pages under the area (decision 844). */
export default async function AccountPageCrumbs({ params }: AccountPageCrumbsProps) {
  const { segments } = await params;

  return <RouteCrumbs segments={['account', ...segments]} />;
}
