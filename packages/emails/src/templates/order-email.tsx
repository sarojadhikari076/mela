import { Body, Button, Container, Head, Heading, Html, Preview, Text } from 'react-email';

export type OrderEmailProps = {
  firstName: string;
  eventName: string;
  when: string;
  where: string;
  orderCode: string;
  lines: string[];
  total: string;
  url: string;
};

export function OrderEmail({
  firstName,
  eventName,
  when,
  where,
  orderCode,
  lines,
  total,
  url,
}: OrderEmailProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{`Your tickets for ${eventName}. Order ${orderCode}.`}</Preview>
      <Body>
        <Container>
          <Heading>You&apos;re going, {firstName}!</Heading>
          <Text>
            {eventName}
            <br />
            {when}
            <br />
            {where}
          </Text>
          <Button href={url}>View your tickets</Button>
          <Text>
            Order {orderCode}
            {lines.map((line) => (
              <span key={line}>
                <br />
                {line}
              </span>
            ))}
            <br />
            Total {total}
          </Text>
          <Text>
            Keep this email. Anyone with the link can see your tickets, so please don&apos;t forward
            it.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
