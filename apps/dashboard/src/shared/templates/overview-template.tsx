import type { ReactNode } from 'react';

export type OverviewTemplateProps = {
  /** The page's sentence, as its title. */
  header: ReactNode;
  kpis?: ReactNode;
  /** What needs the person, only when there is any: under the figures, and first on a phone. */
  attention?: ReactNode;
  /** The wide panel, such as the sales chart. */
  main?: ReactNode;
  /** The narrow column beside it, such as what's coming up. Under it on a phone. */
  aside?: ReactNode;
  /** Full-width panels under the rest. */
  children?: ReactNode;
};

const isShown = (slot: ReactNode) => slot !== undefined && slot !== null && slot !== false;

/**
 * The overview page (decision 745): a sentence, three to five figures, what needs attention, a
 * wide panel with a narrow one beside it from 840px of page, then the rest at full width.
 */
export function OverviewTemplate({
  header,
  kpis,
  attention,
  main,
  aside,
  children,
}: OverviewTemplateProps) {
  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="flex flex-col gap-6">
        {kpis}
        {isShown(attention) && (
          <div className="order-first min-w-0 @expanded/page:order-none">{attention}</div>
        )}
        {(isShown(main) || isShown(aside)) && (
          <div className="grid items-start gap-6 @expanded/page:grid-cols-3">
            {isShown(main) && (
              <div
                className={`flex min-w-0 flex-col gap-6 ${isShown(aside) ? '@expanded/page:col-span-2' : '@expanded/page:col-span-3'}`}
              >
                {main}
              </div>
            )}
            {isShown(aside) && (
              <div
                className={`flex min-w-0 flex-col gap-6 ${isShown(main) ? '' : '@expanded/page:col-span-3'}`}
              >
                {aside}
              </div>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
