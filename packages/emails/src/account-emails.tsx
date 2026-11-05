import type { EmailSite } from './components/layout.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';
import { WelcomeEmail } from './templates/welcome-email.js';

/** Emails about a person's own account. Each goes to that person only. */

const SECURITY_FOOTER =
  'We send this whenever something changes how you sign in, so you’d know if it wasn’t you.';

type RenderWelcomeEmailArgs = {
  site: EmailSite;
  name: string;
};

export function renderWelcomeEmail(props: RenderWelcomeEmailArgs): Promise<RenderedEmail> {
  return renderEmail('Welcome to TicketPulse', <WelcomeEmail {...props} />);
}

type RenderPasswordResetEmailArgs = {
  site: EmailSite;
  name: string;
  url: string;
  minutes: number;
};

export function renderPasswordResetEmail({
  site,
  name,
  url,
  minutes,
}: RenderPasswordResetEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    'Reset your TicketPulse password',
    <NoticeEmail
      action={{ label: 'Choose a new password', url }}
      audience="organiser"
      callout={{
        tone: 'neutral',
        title: "If you didn't ask for this",
        body: 'You can ignore it. Your password stays the same, and nobody can change it without this link.',
      }}
      eyebrow="Account security"
      footer={SECURITY_FOOTER}
      heading="Reset your password"
      paragraphs={[
        `Hi ${name}, choose a new password with the button below. The link works once, for ${String(minutes)} minutes, and signs you out everywhere else.`,
      ]}
      preview={`Choose a new password. The link works for ${String(minutes)} minutes.`}
      site={site}
    />,
  );
}

type RenderPasswordChangedEmailArgs = {
  site: EmailSite;
  name: string;
  resetUrl: string;
};

export function renderPasswordChangedEmail({
  site,
  name,
  resetUrl,
}: RenderPasswordChangedEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    'Your TicketPulse password was changed',
    <NoticeEmail
      action={{ label: 'Reset my password', url: resetUrl }}
      audience="organiser"
      callout={{
        tone: 'danger',
        title: 'Wasn’t you?',
        body: 'Reset your password now, then turn on two-step verification under Security.',
      }}
      eyebrow="Account security"
      footer={SECURITY_FOOTER}
      heading="Your password was changed"
      paragraphs={[
        `Hi ${name}, the password for your TicketPulse account was just changed, and every device was signed out.`,
      ]}
      preview="Your password was just changed, and every device was signed out."
      site={site}
    />,
  );
}

type RenderTwoFactorChangedEmailArgs = {
  site: EmailSite;
  name: string;
  isEnabled: boolean;
  /** When it happened, in words. */
  when: string;
};

export function renderTwoFactorChangedEmail({
  site,
  name,
  isEnabled,
  when,
}: RenderTwoFactorChangedEmailArgs): Promise<RenderedEmail> {
  const state = isEnabled ? 'turned on' : 'turned off';

  return renderEmail(
    `Two-step verification was ${state}`,
    <NoticeEmail
      action={{ label: 'Review your security', url: `${site.dashboardUrl}/security` }}
      audience="organiser"
      callout={
        isEnabled
          ? {
              tone: 'success',
              title: 'Keep your backup codes safe',
              body: 'They’re the only way in if you lose your phone. Each one works once.',
            }
          : {
              tone: 'danger',
              title: 'Wasn’t you?',
              body: 'Reset your password straight away, then turn two-step verification back on.',
            }
      }
      details={[
        { label: 'Two-step verification', value: isEnabled ? 'On' : 'Off' },
        { label: 'When', value: when },
      ]}
      eyebrow="Account security"
      footer={SECURITY_FOOTER}
      heading={`Two-step verification is ${isEnabled ? 'on' : 'off'}`}
      paragraphs={[
        isEnabled
          ? `Hi ${name}, signing in now asks for a code from your authenticator app as well as your password.`
          : `Hi ${name}, signing in no longer asks for a code from your authenticator app. Only your password protects your account now.`,
      ]}
      preview={`Two-step verification was ${state} for your account.`}
      site={site}
    />,
  );
}

const PROVIDERS = { google: 'Google', apple: 'Apple' } as const;

type RenderSignInMethodEmailArgs = {
  site: EmailSite;
  name: string;
  provider: keyof typeof PROVIDERS;
  isConnected: boolean;
  when: string;
};

export function renderSignInMethodEmail({
  site,
  name,
  provider,
  isConnected,
  when,
}: RenderSignInMethodEmailArgs): Promise<RenderedEmail> {
  const providerName = PROVIDERS[provider];

  return renderEmail(
    isConnected
      ? `${providerName} sign-in was connected to your account`
      : `${providerName} sign-in was removed from your account`,
    <NoticeEmail
      action={{ label: 'Review your security', url: `${site.dashboardUrl}/security` }}
      audience="organiser"
      callout={{
        tone: 'danger',
        title: 'Wasn’t you?',
        body: `Reset your password, then ${isConnected ? `disconnect ${providerName}` : 'check your sign-in methods'} on Security.`,
      }}
      details={[
        { label: 'Sign-in method', value: providerName },
        { label: 'Change', value: isConnected ? 'Connected' : 'Disconnected' },
        { label: 'When', value: when },
      ]}
      eyebrow="Account security"
      footer={SECURITY_FOOTER}
      heading={
        isConnected ? `You can sign in with ${providerName}` : `${providerName} sign-in is off`
      }
      paragraphs={[
        isConnected
          ? `Hi ${name}, your ${providerName} account was connected, so Continue with ${providerName} now signs you in.`
          : `Hi ${name}, your ${providerName} account was disconnected, so it no longer signs you in.`,
      ]}
      preview={`${providerName} sign-in was ${isConnected ? 'connected to' : 'removed from'} your account.`}
      site={site}
    />,
  );
}
