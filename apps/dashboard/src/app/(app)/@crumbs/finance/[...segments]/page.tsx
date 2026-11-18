import { RouteCrumbs } from '../../../../../shared/shell/route-crumbs';

export type FinanceCrumbsProps = { params: Promise<{ segments: string[] }> };

export default async function FinanceCrumbs({ params }: FinanceCrumbsProps) {
  const { segments } = await params;

  return <RouteCrumbs segments={['finance', ...segments]} />;
}
