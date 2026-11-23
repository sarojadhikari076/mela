import { shortPhone } from '@mela/buyer-core';
import { MAX_DELEGATES, type DelegateView, type FamilyBooking } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { useTranslations } from 'use-intl';

import { FamilyHeader } from '../../shared/family/family-header';
import { PageScroll } from '../../shared/page-frame';

export type PeopleScreenProps = {
  booking: FamilyBooking & { delegates: DelegateView[] };
  onAdd: () => void;
  onOpen: (delegate: DelegateView) => void;
  onShare: () => void;
};

/** "Payments · Guests": what someone may do, in a line; nothing beyond the function itself. */
function useMayText() {
  const t = useTranslations('family.delegates');

  return ({ permissions }: DelegateView) =>
    permissions.length === 0
      ? t('onlySees')
      : permissions.map((permission) => t(`short.${permission}`)).join(' · ');
}

/**
 * The people the host trusts with the family's page (doc 22's P2a, decision 924): each opens it
 * with a code to their own mobile, and sees the money, the guests or the gifts only if the host
 * says so. Removing someone shuts them out on their next tap. The venue never sees this list.
 */
export function PeopleScreen({ booking, onAdd, onOpen, onShare }: PeopleScreenProps) {
  const t = useTranslations('family.delegates');
  const mayText = useMayText();
  const isFull = booking.delegates.length >= MAX_DELEGATES;

  return (
    <PageScroll>
      <FamilyHeader booking={booking} eyebrow={t('title')}>
        <Text className="text-sm text-muted">{t('description')}</Text>
      </FamilyHeader>
      <Section
        action={isFull ? undefined : { label: t('add'), icon: 'addPerson', onPress: onAdd }}
        footer={isFull ? t('limit') : undefined}
        title={t('whoOpens')}
      >
        {booking.delegates.length === 0 ? (
          <Text className="text-base text-muted">{t('none')}</Text>
        ) : (
          <ListCard inset="leading" look="inset">
            {booking.delegates.map((delegate) => (
              <ListRow
                key={delegate.id}
                leading={<InitialsAvatar name={delegate.name} />}
                onPress={() => {
                  onOpen(delegate);
                }}
                pressOpens="menu"
                subtitle={`${shortPhone(delegate.phone)} · ${mayText(delegate)}`}
                subtitleLines={2}
                title={delegate.name}
              />
            ))}
          </ListCard>
        )}
      </Section>
      {booking.delegates.length > 0 && (
        <Section footer={t('shareHint')} title={t('shareTitle')}>
          <ListCard inset="leading" look="inset">
            <ListRow
              leading={<IconTile name="share" tone="accent" />}
              onPress={onShare}
              pressOpens="action"
              title={t('share')}
            />
          </ListCard>
        </Section>
      )}
    </PageScroll>
  );
}
