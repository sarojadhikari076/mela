import { Section, Text } from 'react-email';

import { CARD_PADDING, EmailLayout, text } from './email-layout.js';

export type TicketLookupEmailProps = { code: string; minutes: number };

export function TicketLookupEmail({ code, minutes }: TicketLookupEmailProps) {
  return (
    <EmailLayout
      footer="If you didn't ask for this, you can ignore it. Nobody can see your tickets without this code."
      preview={`Your code is ${code}.`}
    >
      <Section style={{ padding: CARD_PADDING }}>
        <Text style={text.heading}>Find your tickets</Text>
        <Text style={{ ...text.body, marginTop: '12px' }}>
          Enter this code to see your orders. It works once, for {minutes} minutes.
        </Text>
        <Text
          style={{
            ...text.heading,
            fontFamily: 'SFMono-Regular, Menlo, Consolas, monospace',
            letterSpacing: '0.12em',
            marginTop: '24px',
          }}
        >
          {code}
        </Text>
      </Section>
    </EmailLayout>
  );
}
