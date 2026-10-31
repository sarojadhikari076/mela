import { Body, Container, Head, Heading, Html, Preview, Text } from 'react-email';

export function WelcomeEmail({ name }: { name: string }) {
  return (
    <Html lang="en">
      <Head />
      <Preview>Your TicketPulse account is ready.</Preview>
      <Body>
        <Container>
          <Heading>Welcome to TicketPulse</Heading>
          <Text>Hi {name}, your account is ready.</Text>
        </Container>
      </Body>
    </Html>
  );
}
