import type { ReactNode } from 'react';

import { Actions, Button, FallbackLink } from '../components/actions.js';
import {
  Block,
  Callout,
  CodeBox,
  Details,
  Eyebrow,
  Heading,
  Paragraph,
  type DetailRow,
} from '../components/blocks.js';
import { EmailLayout, type EmailAudience, type EmailSite } from '../components/layout.js';
import { COLORS } from '../components/theme.js';

export type NoticeTone = 'neutral' | 'success' | 'warning' | 'danger';

export type NoticeEmailProps = {
  site: EmailSite;
  audience: EmailAudience;
  preview: string;
  /** What kind of email, such as "Account security". */
  eyebrow: string;
  /** Shown at the header's right. */
  label?: string;
  heading: string;
  paragraphs: ReactNode[];
  code?: { value: string; caption: ReactNode };
  details?: DetailRow[];
  callout?: { tone: NoticeTone; title?: string; body: ReactNode };
  action?: { label: string; url: string; showLink?: boolean };
  footer: ReactNode;
};

/**
 * The calm frame for account, team and organiser emails: a label, a heading in sentence case, a
 * few short paragraphs, the facts, and at most one action. Buyers' event emails use the Stage hero.
 */
export function NoticeEmail({
  site,
  audience,
  preview,
  eyebrow,
  label,
  heading,
  paragraphs,
  code,
  details,
  callout,
  action,
  footer,
}: NoticeEmailProps) {
  const eyebrowColor = callout?.tone === 'danger' ? COLORS.danger : COLORS.accent;

  return (
    <EmailLayout
      audience={audience}
      footer={footer}
      {...(label && { label })}
      preview={preview}
      site={site}
    >
      <Block isFirst isLast>
        <Eyebrow color={eyebrowColor}>{eyebrow}</Eyebrow>
        <Heading>{heading}</Heading>
        {paragraphs.map((paragraph, index) => (
          <Paragraph key={index}>{paragraph}</Paragraph>
        ))}
        {code && <CodeBox caption={code.caption} code={code.value} />}
        {details && details.length > 0 && <Details rows={details} />}
        {callout && (
          <Callout tone={callout.tone} {...(callout.title && { title: callout.title })}>
            {callout.body}
          </Callout>
        )}
        {action && (
          <>
            <Actions>
              <Button href={action.url}>{action.label}</Button>
            </Actions>
            {action.showLink && <FallbackLink href={action.url} />}
          </>
        )}
      </Block>
    </EmailLayout>
  );
}
