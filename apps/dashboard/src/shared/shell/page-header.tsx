import { Heading, Paragraph } from '@heroui/react';
import { PageTitle } from '@mela/ui';
import type { ReactNode } from 'react';

export type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** A `StatusChip` beside the title, never at the far right. */
  status?: ReactNode;
  /** 2 under an object's header, where the object's name is the `h1`. */
  level?: 1 | 2;
};

/**
 * The height of a button beside the title: 40px on a phone and 36px from `md`, as doc 04's
 * fields and buttons are. The title's first line and the actions both take it, so a one-line
 * title and its button share a centre (decision 894).
 */
const CONTROL_ROW = 'min-h-10 md:min-h-9';

/**
 * Every page's title, with its actions at the end of the same line for as long as they fit
 * (decision 894): the title gives way down to 10rem, wrapping its own words, and only then do
 * the actions take the next line, at its start. One row that wraps, not a column that turns into
 * a row at a breakpoint, so "Bookings" keeps "Log enquiry" beside it on a phone. The description
 * runs under that row at the page's width, never in the title's share of it (decision 909): beside
 * a button on a phone, a booking's facts wrapped four lines deep in a column half the screen wide.
 */
export function PageHeader({ title, description, actions, status, level = 1 }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-1">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div
          className={`flex min-w-0 flex-[1_1_10rem] flex-wrap items-center gap-x-3 gap-y-1 ${CONTROL_ROW}`}
        >
          {level === 1 ? (
            <PageTitle className="min-w-0" density="app">
              {title}
            </PageTitle>
          ) : (
            <Heading className="min-w-0 text-lg font-semibold" level={2}>
              {title}
            </Heading>
          )}
          {status}
        </div>
        {actions && (
          <div className={`flex max-w-full shrink-0 flex-wrap items-center gap-2 ${CONTROL_ROW}`}>
            {actions}
          </div>
        )}
      </div>
      {description !== undefined && description !== '' && (
        <Paragraph className="max-w-prose text-muted">{description}</Paragraph>
      )}
    </header>
  );
}
