import { Paragraph } from '@heroui/react';
import { PageTitle } from '@mela/ui';
import type { ReactNode, Ref } from 'react';

export type AuthHeaderProps = {
  heading: string;
  lead?: ReactNode;
  /** Takes focus when a step replaces the one before it on the same page. */
  headingRef?: Ref<HTMLHeadingElement>;
};

/** The title and one-line lead every sign-in, sign-up and setup page opens with. */
export function AuthHeader({ heading, lead, headingRef }: AuthHeaderProps) {
  return (
    <div className="flex flex-col gap-1">
      <PageTitle className="outline-none" density="app" ref={headingRef} tabIndex={-1}>
        {heading}
      </PageTitle>
      {lead !== undefined && <Paragraph className="text-muted">{lead}</Paragraph>}
    </div>
  );
}
