import { Heading, Paragraph } from '@heroui/react';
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
      <Heading ref={headingRef} className="text-2xl outline-none" level={1} tabIndex={-1}>
        {heading}
      </Heading>
      {lead !== undefined && <Paragraph className="text-muted">{lead}</Paragraph>}
    </div>
  );
}
