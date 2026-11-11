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
import { useWords } from '../i18n.js';

export type WelcomeEmailProps = { site: EmailSite; name: string };

/** After sign-up: the three steps between an account and a first sale. */
export function WelcomeEmail({ site, name }: WelcomeEmailProps) {
  const t = useWords();

  return (
    <EmailLayout
      audience="organiser"
      footer={t('welcome.footer')}
      preview={t('welcome.preview')}
      site={site}
    >
      <Block isFirst>
        <Eyebrow>{t('welcome.eyebrow')}</Eyebrow>
        <Heading>{t('welcome.heading', { name })}</Heading>
        <Paragraph>{t('welcome.intro')}</Paragraph>
        <Actions>
          <Button href={site.dashboardUrl}>{t('welcome.open')}</Button>
        </Actions>
      </Block>
      <Block isLast>
        <Divider />
        <SectionTitle>{t('welcome.stepsTitle')}</SectionTitle>
        <Steps
          steps={[
            { title: t('welcome.organisationTitle'), detail: t('welcome.organisationDetail') },
            { title: t('welcome.stripeTitle'), detail: t('welcome.stripeDetail') },
            { title: t('welcome.publishTitle'), detail: t('welcome.publishDetail') },
          ]}
        />
        <Callout title={t('welcome.joiningTitle')}>{t('welcome.joiningBody')}</Callout>
      </Block>
    </EmailLayout>
  );
}
