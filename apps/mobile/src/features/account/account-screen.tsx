import { LANGUAGE_NAMES, LANGUAGES, type AccountContact, type Language } from '@mela/contracts';
import { THEME_CHOICES, type ThemeChoice } from '@mela/native/appearance';
import { phoneText } from '@mela/native/phone-text';
import { Text } from '@mela/native/text';
import { ChoiceRow } from '@mela/native/ui/choice-row';
import { IconTile } from '@mela/native/ui/icon-tile';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { Button } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { PageTitle } from '../../shared/page-title';

import { HelpSections, type HelpSectionsProps } from './account-sections';

/** A contact as people read it: an address as typed, a mobile as it's said aloud. */
export const contactText = ({ kind, value }: Pick<AccountContact, 'kind' | 'value'>) =>
  kind === 'PHONE' ? phoneText(value) : value;

type ContactsProps = {
  contacts: readonly AccountContact[] | undefined;
  onAdd: () => void;
  onRemove: (contact: AccountContact) => void;
};

/** The emails and mobiles the account reaches tickets through, and the way to add another. */
function Contacts({ contacts, onAdd, onRemove }: ContactsProps) {
  const t = useTranslations('account');

  return (
    <Section footer={t('contactsNote')} title={t('contacts')}>
      {contacts === undefined ? (
        <RowsSkeleton rows={2} />
      ) : (
        <ListCard inset="leading" look="inset">
          {contacts.map((contact) => (
            <ListRow
              key={contact.id ?? `${contact.kind}:${contact.value}`}
              leading={<IconTile name={contact.kind === 'PHONE' ? 'message' : 'mail'} />}
              // What it signs in with goes only with the account; the rest can be removed.
              onPress={
                contact.id === null
                  ? undefined
                  : () => {
                      onRemove(contact);
                    }
              }
              pressOpens="menu"
              subtitle={contact.id === null ? t('signsInWith') : undefined}
              title={contactText(contact)}
            />
          ))}
          <ListRow
            leading={<IconTile name="add" tone="accent" />}
            onPress={onAdd}
            title={t('addContact')}
          />
        </ListCard>
      )}
    </Section>
  );
}

export type AccountScreenProps = {
  /** Who is signed in; null when nobody is. */
  person: { name: string } | null;
  contacts: readonly AccountContact[] | undefined;
  language: Language;
  onLanguageChange: (language: Language) => void;
  theme: ThemeChoice;
  onThemeChange: (theme: ThemeChoice) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onAddContact: () => void;
  onEditName: () => void;
  onRemoveContact: (contact: AccountContact) => void;
  /** Help and rights (doc 23's B6). */
  help: Omit<HelpSectionsProps, 'isSignedIn'>;
};

/**
 * The Account tab (doc 23's B2): who is signed in and the contacts their tickets come through, the
 * account's language and the phone's theme, and signing out. Signed out, the way in.
 */
export function AccountScreen(props: AccountScreenProps) {
  const t = useTranslations('account');
  const signIn = props.contacts?.find(({ id }) => id === null);

  return (
    <TabScroll>
      <PageTitle title={t('title')} />
      {props.person === null ? (
        <View className="items-center gap-5 pt-6">
          <IconTile name="person" size="lg" />
          <View className="items-center gap-2">
            <Text className="text-center text-xl font-semibold text-foreground">
              {t('signedOutTitle')}
            </Text>
            <Text className="text-center text-base text-muted">{t('signedOutLead')}</Text>
          </View>
          <Button className="w-full" onPress={props.onSignIn} size="lg">
            {t('signIn')}
          </Button>
        </View>
      ) : (
        <>
          <ListCard look="inset">
            {props.person.name === '' ? (
              // An account made by a code has no name until it's given one.
              <ListRow
                leading={<IconTile name="person" tone="accent" />}
                onPress={props.onEditName}
                pressOpens="page"
                subtitle={t('addNameHint')}
                title={t('addName')}
              />
            ) : (
              <ListRow
                leading={<InitialsAvatar name={props.person.name} />}
                onPress={props.onEditName}
                pressOpens="page"
                subtitle={signIn && contactText(signIn)}
                title={props.person.name}
              />
            )}
          </ListCard>
          <Contacts
            contacts={props.contacts}
            onAdd={props.onAddContact}
            onRemove={props.onRemoveContact}
          />
        </>
      )}
      <Preferences {...props} />
      <HelpSections {...props.help} isSignedIn={props.person !== null} />
      {props.person !== null && (
        <ListCard look="inset">
          <ListRow
            isDestructive
            leading={<IconTile name="signOut" tone="danger" />}
            onPress={props.onSignOut}
            title={t('signOut')}
          />
        </ListCard>
      )}
    </TabScroll>
  );
}

/** The language, the account's once signed in, and the phone's theme. */
function Preferences({
  person,
  language,
  onLanguageChange,
  theme,
  onThemeChange,
}: AccountScreenProps) {
  const t = useTranslations('account');

  return (
    <Section title={t('preferences')}>
      <ListCard inset="leading" look="inset">
        {person !== null && (
          <ChoiceRow
            choices={LANGUAGES}
            icon="language"
            label={(choice) => LANGUAGE_NAMES[choice]}
            onChange={onLanguageChange}
            title={t('language')}
            value={language}
          />
        )}
        <ChoiceRow
          choices={THEME_CHOICES}
          icon="sun"
          label={(choice) => t(`themes.${choice}`)}
          note=""
          onChange={onThemeChange}
          title={t('theme')}
          value={theme}
        />
      </ListCard>
    </Section>
  );
}
