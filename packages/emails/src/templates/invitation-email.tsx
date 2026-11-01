import { Button, Section, Text } from 'react-email';

import { CARD_PADDING, EmailLayout, primaryButton, text } from './email-layout.js';

export type InvitationEmailProps = {
  organizationName: string;
  inviterName: string;
  roleName: string;
  url: string;
};

export function InvitationEmail({
  organizationName,
  inviterName,
  roleName,
  url,
}: InvitationEmailProps) {
  return (
    <EmailLayout
      footer="This link works for 7 days. If you weren't expecting it, you can ignore this email."
      preview={`${inviterName} invited you to ${organizationName} on TicketPulse.`}
    >
      <Section style={{ padding: CARD_PADDING }}>
        <Text style={text.heading}>Join {organizationName}</Text>
        <Text style={{ ...text.body, marginTop: '12px' }}>
          {inviterName} invited you to help run events at {organizationName} as {roleName}.
        </Text>
        <Button href={url} style={{ ...primaryButton, marginTop: '24px' }}>
          Accept invitation
        </Button>
      </Section>
    </EmailLayout>
  );
}
