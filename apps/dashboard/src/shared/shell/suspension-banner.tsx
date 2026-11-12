import { TriangleExclamation } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';

export type SuspensionBannerProps = { name: string; reason: string };

/** Across the top of every page while Mela has suspended the organisation (decision 272). */
export function SuspensionBanner({ name, reason }: SuspensionBannerProps) {
  return (
    <div
      className="flex items-start gap-2 border-b border-separator bg-danger-soft px-4 py-2.5 text-sm text-danger-soft-foreground"
      role="status"
    >
      <TriangleExclamation aria-hidden className="mt-0.5 size-4 shrink-0" />
      {/* The banner owns the colour and the size; see `report-issue-form.tsx`. */}
      <Paragraph size="sm" className="text-inherit">
        <strong>Mela has suspended {name}.</strong> “{reason}” Nothing sells, and you can only read,
        refund and scan until it’s lifted. Reply to Mela support to sort it out.
      </Paragraph>
    </div>
  );
}
