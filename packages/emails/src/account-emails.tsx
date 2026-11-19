import type { Language } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { translatorFor } from './i18n.js';
import { renderEmailIn, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';
import { WelcomeEmail } from './templates/welcome-email.js';

/**
 * Emails about a person's own account. Each goes to that person only, in the language they read
 * the dashboard in (decision 442).
 */

type AccountEmailArgs = { site: EmailSite; name: string; language: Language };

export function renderWelcomeEmail({
  language,
  ...props
}: AccountEmailArgs): Promise<RenderedEmail> {
  return renderEmailIn(
    language,
    translatorFor(language)('welcome.subject'),
    <WelcomeEmail {...props} />,
  );
}

type RenderPasswordResetEmailArgs = AccountEmailArgs & { url: string; minutes: number };

export function renderPasswordResetEmail({
  site,
  name,
  language,
  url,
  minutes,
}: RenderPasswordResetEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('security.reset.subject'),
    <NoticeEmail
      action={{ label: t('security.reset.action'), url }}
      audience="organiser"
      callout={{
        tone: 'neutral',
        title: t('security.reset.calloutTitle'),
        body: t('security.reset.calloutBody'),
      }}
      eyebrow={t('security.eyebrow')}
      footer={t('security.footer')}
      heading={t('security.reset.heading')}
      paragraphs={[t('security.reset.body', { name, minutes })]}
      preview={t('security.reset.preview', { minutes })}
      site={site}
    />,
  );
}

type RenderVerifyEmailArgs = AccountEmailArgs & { code: string; minutes: number };

/** The 6-digit code that confirms a new account's address (decision 761). */
export function renderVerifyEmail({
  site,
  name,
  language,
  code,
  minutes,
}: RenderVerifyEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('security.verify.subject', { code }),
    <NoticeEmail
      audience="organiser"
      code={{ value: code, caption: t('security.verify.caption', { minutes }) }}
      eyebrow={t('security.eyebrow')}
      footer={t('security.verify.footer')}
      heading={t('security.verify.heading')}
      paragraphs={[t('security.verify.body', { name })]}
      preview={t('security.verify.preview', { code, minutes })}
      site={site}
    />,
  );
}

type RenderPasswordChangedEmailArgs = AccountEmailArgs & { resetUrl: string };

export function renderPasswordChangedEmail({
  site,
  name,
  language,
  resetUrl,
}: RenderPasswordChangedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('security.changed.subject'),
    <NoticeEmail
      action={{ label: t('security.changed.action'), url: resetUrl }}
      audience="organiser"
      callout={{
        tone: 'danger',
        title: t('security.wasntYou'),
        body: t('security.changed.calloutBody'),
      }}
      eyebrow={t('security.eyebrow')}
      footer={t('security.footer')}
      heading={t('security.changed.heading')}
      paragraphs={[t('security.changed.body', { name })]}
      preview={t('security.changed.preview')}
      site={site}
    />,
  );
}

type RenderTwoFactorChangedEmailArgs = AccountEmailArgs & {
  isEnabled: boolean;
  /** When it happened, in words. */
  when: string;
};

export function renderTwoFactorChangedEmail({
  site,
  name,
  language,
  isEnabled,
  when,
}: RenderTwoFactorChangedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const state = isEnabled ? 'on' : 'off';

  return renderEmailIn(
    language,
    t(`security.twoFactor.${state}.subject`),
    <NoticeEmail
      action={{ label: t('security.review'), url: `${site.dashboardUrl}/account/security` }}
      audience="organiser"
      callout={
        isEnabled
          ? {
              tone: 'success',
              title: t('security.twoFactor.on.calloutTitle'),
              body: t('security.twoFactor.on.calloutBody'),
            }
          : {
              tone: 'danger',
              title: t('security.wasntYou'),
              body: t('security.twoFactor.off.calloutBody'),
            }
      }
      details={[
        { label: t('security.twoFactor.label'), value: t(`security.twoFactor.${state}.value`) },
        { label: t('security.when'), value: when },
      ]}
      eyebrow={t('security.eyebrow')}
      footer={t('security.footer')}
      heading={t(`security.twoFactor.${state}.heading`)}
      paragraphs={[t(`security.twoFactor.${state}.body`, { name })]}
      preview={t(`security.twoFactor.${state}.preview`)}
      site={site}
    />,
  );
}

const PROVIDERS = { google: 'Google', apple: 'Apple' } as const;

type RenderSignInMethodEmailArgs = AccountEmailArgs & {
  provider: keyof typeof PROVIDERS;
  isConnected: boolean;
  when: string;
};

export function renderSignInMethodEmail({
  site,
  name,
  language,
  provider,
  isConnected,
  when,
}: RenderSignInMethodEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const providerName = PROVIDERS[provider];
  const change = isConnected ? 'connected' : 'disconnected';
  const words = { name, provider: providerName };

  return renderEmailIn(
    language,
    t(`security.signIn.${change}.subject`, words),
    <NoticeEmail
      action={{ label: t('security.review'), url: `${site.dashboardUrl}/account/security` }}
      audience="organiser"
      callout={{
        tone: 'danger',
        title: t('security.wasntYou'),
        body: t(`security.signIn.${change}.calloutBody`, words),
      }}
      details={[
        { label: t('security.signIn.method'), value: providerName },
        { label: t('security.signIn.change'), value: t(`security.signIn.${change}.value`) },
        { label: t('security.when'), value: when },
      ]}
      eyebrow={t('security.eyebrow')}
      footer={t('security.footer')}
      heading={t(`security.signIn.${change}.heading`, words)}
      paragraphs={[t(`security.signIn.${change}.body`, words)]}
      preview={t(`security.signIn.${change}.preview`, words)}
      site={site}
    />,
  );
}
