import { Button, Section, Text } from 'react-email';

import { CARD_PADDING, EmailLayout, primaryButton, text } from './email-layout.js';

export type PasswordResetEmailProps = { name: string; url: string; minutes: number };

export function PasswordResetEmail({ name, url, minutes }: PasswordResetEmailProps) {
  return (
    <EmailLayout
      footer="If you didn't ask for this, you can ignore it. Your password stays the same, and nobody can change it without this link."
      preview="Choose a new password for TicketPulse."
    >
      <Section style={{ padding: CARD_PADDING }}>
        <Text style={text.heading}>Reset your password</Text>
        <Text style={{ ...text.body, marginTop: '12px' }}>
          Hi {name}, choose a new password with the button below. The link works once, for {minutes}{' '}
          minutes, and signs you out everywhere else.
        </Text>
        <Button href={url} style={{ ...primaryButton, marginTop: '24px' }}>
          Choose a new password
        </Button>
      </Section>
    </EmailLayout>
  );
}
