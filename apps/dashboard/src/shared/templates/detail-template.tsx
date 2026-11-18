import type { ReactNode } from 'react';

export type DetailTemplateProps = {
  /** The object's header: its name, state and actions. */
  header: ReactNode;
  children: ReactNode;
  /** Supporting facts, notes and history, in a 320px column beside the main one from 840px. */
  rail?: ReactNode;
  /** Two or three of the rail's facts, shown above the main column on a phone only. */
  facts?: ReactNode;
};

/**
 * The detail page (decision 745): one object, its panels in the main column and what supports
 * them in a right rail, as Stripe's detail pages split them. Widths follow the page's own
 * container, so a 1024px window with the sidebar open has no rail and the rail falls below.
 */
export function DetailTemplate({ header, children, rail, facts }: DetailTemplateProps) {
  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="grid items-start gap-6 @expanded/page:grid-cols-[minmax(0,1fr)_var(--container-rail)]">
        {facts !== undefined && <div className="@medium/page:hidden">{facts}</div>}
        <div className="flex min-w-0 flex-col gap-6">{children}</div>
        {rail !== undefined && <aside className="flex min-w-0 flex-col gap-6">{rail}</aside>}
      </div>
    </div>
  );
}
