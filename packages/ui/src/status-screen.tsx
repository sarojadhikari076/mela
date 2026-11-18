import { Heading, Paragraph } from '@heroui/react';
import type { ReactNode } from 'react';

export type StatusScreenProps = {
  code: string;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  /**
   * False inside the dashboard's shell, where the sidebar stays. The shell already has the page's
   * one `main`, so the screen is then a plain block inside it.
   */
  isFullPage?: boolean;
  /** Set to `main` where no layout provides the skip link's target. */
  id?: string;
  /** An id support can look the failure up by, such as the error's digest. */
  reference?: string;
};

/**
 * A whole page that says something went wrong, used for 400, 403, 404 and 500. The code is there
 * for support and search, so the sentence carries the meaning and the code stays quiet.
 */
export function StatusScreen({
  code,
  title,
  children,
  actions,
  isFullPage = true,
  id,
  reference,
}: StatusScreenProps) {
  const Root = isFullPage ? 'main' : 'div';

  return (
    <Root
      id={id}
      className={`mx-auto flex w-full max-w-lg flex-col justify-center gap-6 px-4 ${
        isFullPage ? 'min-h-dvh py-16' : 'min-h-[60dvh] py-8'
      }`}
    >
      <div className="flex flex-col gap-3">
        <Paragraph size="sm" className="font-medium text-muted tabular-nums">
          Error {code}
        </Paragraph>
        <Heading level={1} className="font-display text-3xl font-semibold text-balance sm:text-4xl">
          {title}
        </Heading>
        <div className="text-pretty text-muted">{children}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
      {reference !== undefined && (
        <Paragraph size="xs" className="font-mono text-muted">
          {reference}
        </Paragraph>
      )}
    </Root>
  );
}
