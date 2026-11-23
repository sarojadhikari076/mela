import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { useTranslations } from 'use-intl';

import { EmailSettings, type EmailSettingsProps } from './email-settings';
import { PushSettings, type PushSettingsProps } from './push-settings';

export type NotificationsScreenProps = {
  /** The phone's permission and the account's switches for each push (decision 1001). */
  pushes: PushSettingsProps;
  /** The account's switches for each email to the team (decision 846). */
  emails: EmailSettingsProps;
};

/**
 * Settings › Notifications (decisions 846, 1001 and 1016): the pushes to this phone, then the emails
 * to the account's address, each a switch that saves as it moves and follows the person to the web.
 */
export function NotificationsScreen({ pushes, emails }: NotificationsScreenProps) {
  const t = useTranslations('settings');

  return (
    <SettingsPage>
      <Section footer={t('notificationsNote')} title={t('pushesTitle')}>
        <PushSettings {...pushes} />
      </Section>
      {emails.kinds.length > 0 && (
        <Section footer={t('emailsNote')} title={t('emailsTitle')}>
          <EmailSettings {...emails} />
        </Section>
      )}
    </SettingsPage>
  );
}
