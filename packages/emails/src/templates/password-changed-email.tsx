import { Button, Section, Text } from 'react-email';

import { CARD_PADDING, EmailLayout, primaryButton, text } from './email-layout.js';

export type PasswordChangedEmailProps = { name: string; resetUrl: string };

/** Sent after every reset, so someone who didn't do it finds out and can take the account back. */
export function PasswordChangedEmail({ name, resetUrl }: PasswordChangedEmailProps) {
  return (
    <EmailLayout
      footer="We send this whenever your password changes."
      preview="Your TicketPulse password was just changed."
    >
      <Section style={{ padding: CARD_PADDING }}>
        <Text style={text.heading}>Your password was changed</Text>
        <Text style={{ ...text.body, marginTop: '12px' }}>
          Hi {name}, the password for your TicketPulse account was just changed, and every device
          was signed out.
        </Text>
        <Text style={{ ...text.body, marginTop: '12px' }}>
          If this wasn’t you, reset it now, and turn on two-step verification under Security.
        </Text>
        <Button href={resetUrl} style={{ ...primaryButton, marginTop: '24px' }}>
          Reset my password
        </Button>
      </Section>
    </EmailLayout>
  );
}
