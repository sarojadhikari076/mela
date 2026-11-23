import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

/** The storefront's legal pages, which Mela opens in its in-app browser rather than rewrites. */
export const LEGAL_PAGES = ['terms', 'privacy', 'cookies'] as const;

export type LegalPage = (typeof LEGAL_PAGES)[number];

export type HelpSectionsProps = {
  isSignedIn: boolean;
  onNotifications: () => void;
  onProblems: () => void;
  onComplain: () => void;
  onMyData: () => void;
  onLegal: (page: LegalPage) => void;
};

const LEGAL_ICONS = { terms: 'document', privacy: 'shield', cookies: 'info' } as const;

/**
 * Account's help and rights (doc 23's B6): the account's pushes, the problems it reported, a
 * complaint to Mela, its data, and the storefront's terms, privacy and cookies notices. Signed
 * out, only what needs no account: a complaint and the legal pages.
 */
export function HelpSections({
  isSignedIn,
  onNotifications,
  onProblems,
  onComplain,
  onMyData,
  onLegal,
}: HelpSectionsProps) {
  const t = useTranslations('account');

  return (
    <>
      {isSignedIn && (
        <ListCard inset="leading" look="inset">
          <ListRow
            leading={<IconTile name="bell" />}
            onPress={onNotifications}
            title={t('notifications')}
          />
        </ListCard>
      )}
      <Section title={t('helpTitle')}>
        <ListCard inset="leading" look="inset">
          {isSignedIn && (
            <ListRow
              leading={<IconTile name="issue" />}
              onPress={onProblems}
              subtitle={t('problemsHint')}
              title={t('problems')}
            />
          )}
          <ListRow
            leading={<IconTile name="megaphone" />}
            onPress={onComplain}
            subtitle={t('complainHint')}
            title={t('complain')}
          />
          {isSignedIn && (
            <ListRow
              leading={<IconTile name="key" />}
              onPress={onMyData}
              subtitle={t('myDataHint')}
              title={t('myData')}
            />
          )}
        </ListCard>
      </Section>
      <Section title={t('legalTitle')}>
        <ListCard inset="leading" look="inset">
          {LEGAL_PAGES.map((page) => (
            <ListRow
              key={page}
              leading={<IconTile name={LEGAL_ICONS[page]} />}
              onPress={() => {
                onLegal(page);
              }}
              pressOpens="browser"
              title={t(`legal.${page}`)}
            />
          ))}
        </ListCard>
      </Section>
    </>
  );
}
