import type { BrandColorId } from '@mela/contracts';

import { Actions, Button } from '../components/actions.js';
import { Block, Callout, Details, Eyebrow, Heading, Paragraph } from '../components/blocks.js';
import { EmailLayout, type EmailSite } from '../components/layout.js';
import { COLORS } from '../components/theme.js';

export type OrderNoticeEmailProps = {
  site: EmailSite;
  subject: string;
  /** What kind of notice, such as "Refund". */
  eyebrow: string;
  heading: string;
  /** Each is its own paragraph. */
  paragraphs: string[];
  /** The figure the notice is about, such as the amount refunded. */
  highlight?: { label: string; value: string } | null;
  /** Something the reader should check, in its own panel. */
  note?: string | null;
  eventName: string;
  organiserName: string;
  /** The organiser's colour. */
  brand?: BrandColorId;
  /** Null when the notice isn't about one order. */
  orderCode: string | null;
  /** Null when no ticket on the order still works. */
  url: string | null;
  urlLabel?: string;
};

/** Something changed on a booking, in plain words, with who to ask about it. */
export function OrderNoticeEmail({
  site,
  eyebrow,
  heading,
  paragraphs,
  highlight = null,
  note = null,
  eventName,
  organiserName,
  brand,
  orderCode,
  url,
  urlLabel = 'View your tickets',
}: OrderNoticeEmailProps) {
  return (
    <EmailLayout
      audience="buyer"
      brand={brand}
      footer={`Questions about this booking? Ask ${organiserName}, who runs ${eventName}. Mela sells tickets on their behalf.`}
      {...(orderCode && { label: orderCode })}
      preview={paragraphs[0] ? `${heading}. ${paragraphs[0]}` : heading}
      site={site}
    >
      <Block isFirst isLast>
        <Eyebrow color={COLORS.muted}>{eyebrow}</Eyebrow>
        <Heading>{heading}</Heading>
        {paragraphs.map((paragraph) => (
          <Paragraph key={paragraph}>{paragraph}</Paragraph>
        ))}
        <Details
          rows={[
            ...(highlight ? [{ label: highlight.label, value: highlight.value }] : []),
            { label: 'Event', value: eventName },
            ...(orderCode ? [{ label: 'Order', value: orderCode }] : []),
            { label: 'Organiser', value: organiserName },
          ]}
        />
        {note && <Callout tone="warning">{note}</Callout>}
        {url && (
          <Actions>
            <Button href={url}>{urlLabel}</Button>
          </Actions>
        )}
      </Block>
    </EmailLayout>
  );
}
