import { Actions, Button } from '../components/actions.js';
import {
  Block,
  Callout,
  Divider,
  Eyebrow,
  Heading,
  Paragraph,
  SectionTitle,
  Steps,
} from '../components/blocks.js';
import { EmailLayout, type EmailSite } from '../components/layout.js';

export type WelcomeEmailProps = { site: EmailSite; name: string };

/** After sign-up: the three steps between an account and a first sale. */
export function WelcomeEmail({ site, name }: WelcomeEmailProps) {
  return (
    <EmailLayout
      audience="organiser"
      footer="You made a Mela account with this address. If that wasn’t you, ignore this email, or reset the password from the sign-in page."
      preview="Your account is ready. Three steps to your first sale."
      site={site}
    >
      <Block isFirst>
        <Eyebrow>Welcome</Eyebrow>
        <Heading>Your account is ready, {name}</Heading>
        <Paragraph>
          Mela sells tickets for festivals and independent events, with honest all-in prices and
          money paid straight to you through Stripe.
        </Paragraph>
        <Actions>
          <Button href={site.dashboardUrl}>Open your dashboard</Button>
        </Actions>
      </Block>
      <Block isLast>
        <Divider />
        <SectionTitle>Three steps to your first sale</SectionTitle>
        <Steps
          steps={[
            {
              title: 'Create your organisation',
              detail: 'Its name is what buyers see as the seller, with your own web address.',
            },
            {
              title: 'Connect Stripe',
              detail: 'In Settings, under Payouts. Ticket money goes to your account, not ours.',
            },
            {
              title: 'Add an event and publish',
              detail: 'Tickets, prices and a refund policy. The checklist tells you what’s left.',
            },
          ]}
        />
        <Callout title="Joining someone’s team?">
          Open the invitation they sent. It takes you straight to their organisation, with no
          setting up.
        </Callout>
      </Block>
    </EmailLayout>
  );
}
