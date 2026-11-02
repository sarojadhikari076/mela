import { Button, Section, Text } from 'react-email';

import { CARD_PADDING, EmailLayout, primaryButton, text } from './email-layout.js';

export type OrderNoticeEmailProps = {
  subject: string;
  heading: string;
  /** Each is its own paragraph. */
  paragraphs: string[];
  eventName: string;
  organiserName: string;
  orderCode: string;
  /** Null when no ticket on the order still works. */
  url: string | null;
};

/** Something changed on an order, in plain words, with who to ask about it. */
export function OrderNoticeEmail({
  heading,
  paragraphs,
  eventName,
  organiserName,
  orderCode,
  url,
}: OrderNoticeEmailProps) {
  return (
    <EmailLayout
      footer={`Questions about this order? Reply to ${organiserName}, who runs ${eventName}.`}
      preview={heading}
    >
      <Section style={{ padding: CARD_PADDING }}>
        <Text style={text.heading}>{heading}</Text>
        <Text style={{ ...text.small, marginTop: '8px' }}>
          {eventName}, order {orderCode}
        </Text>
        {paragraphs.map((paragraph) => (
          <Text key={paragraph} style={{ ...text.body, marginTop: '12px' }}>
            {paragraph}
          </Text>
        ))}
        {url && (
          <Button href={url} style={{ ...primaryButton, marginTop: '24px' }}>
            View your tickets
          </Button>
        )}
      </Section>
    </EmailLayout>
  );
}
