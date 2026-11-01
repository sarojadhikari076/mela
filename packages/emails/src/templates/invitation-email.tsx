import { Body, Button, Container, Head, Heading, Html, Preview, Text } from 'react-email';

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
    <Html lang="en">
      <Head />
      <Preview>{`${inviterName} invited you to ${organizationName} on TicketPulse.`}</Preview>
      <Body>
        <Container>
          <Heading>Join {organizationName}</Heading>
          <Text>
            {inviterName} invited you to help run events at {organizationName} as {roleName}.
          </Text>
          <Button href={url}>Accept invitation</Button>
          <Text>
            This link works for 7 days. If you weren&apos;t expecting it, you can ignore this email.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
