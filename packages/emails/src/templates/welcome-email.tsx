import { Section, Text } from 'react-email';

import { CARD_PADDING, EmailLayout, text } from './email-layout.js';

export function WelcomeEmail({ name }: { name: string }) {
  return (
    <EmailLayout preview="Your TicketPulse account is ready.">
      <Section style={{ padding: CARD_PADDING }}>
        <Text style={text.heading}>Welcome to TicketPulse</Text>
        <Text style={{ ...text.body, marginTop: '12px' }}>Hi {name}, your account is ready.</Text>
      </Section>
    </EmailLayout>
  );
}
