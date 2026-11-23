import { giftsAccess } from '@mela/buyer-core';
import type { FamilyBooking } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import type { ReactElement } from 'react';
import type { RefreshControlProps } from 'react-native';
import { useTranslations } from 'use-intl';

import { FamilyHeader, KeptNotice } from '../../shared/family/family-header';
import { PageScroll } from '../../shared/page-frame';

import { HeadcountCard, MoneyCard, WhereAndWhen } from './family-sections';

/** The family's own pages, each a screen of its own pushed over this one. */
export type FamilyPage = 'money' | 'guests' | 'people' | 'table' | 'gifts' | 'abroad';

export type FamilyScreenProps = {
  booking: FamilyBooking;
  /** When the booking shown was read, and whether reading it again just failed. */
  updatedAt: number;
  isFailing: boolean;
  onOpen: (page: FamilyPage) => void;
  onInvite: () => void;
  refreshControl?: ReactElement<RefreshControlProps>;
};

type PartProps = Pick<FamilyScreenProps, 'booking' | 'onOpen'>;

/** The money for whoever may see it, a tap from the schedule and every receipt. */
function Money({ booking, onOpen }: PartProps) {
  const t = useTranslations('family.money');

  if (booking.money === null) {
    return (
      <Section title={t('title')}>
        <Text className="text-base text-muted">{t('hidden')}</Text>
      </Section>
    );
  }

  return (
    <Section title={t('title')}>
      <MoneyCard money={booking.money} />
      <ListCard inset="leading" look="inset">
        <ListRow
          leading={<IconTile name="receipt" />}
          onPress={() => {
            onOpen('money');
          }}
          pressOpens="page"
          title={t('scheduleAndReceipts')}
          value={String(booking.money.receipts.length)}
        />
      </ListCard>
    </Section>
  );
}

/** The headcount for everyone; the households for the host and `GUESTS`. */
function Guests({ booking, onOpen, onInvite }: PartProps & Pick<FamilyScreenProps, 'onInvite'>) {
  const t = useTranslations('family.guests');
  const invites = booking.access.permissions.includes('GUESTS');

  if (!invites && booking.headcount.households === 0) {
    return null;
  }

  return (
    <Section
      action={invites ? { label: t('add'), icon: 'addPerson', onPress: onInvite } : undefined}
      title={t('title')}
    >
      <HeadcountCard headcount={booking.headcount} />
      {invites && (
        <ListCard inset="leading" look="inset">
          <ListRow
            leading={<IconTile name="guests" />}
            onPress={() => {
              onOpen('guests');
            }}
            pressOpens="page"
            title={t('households')}
            value={String(booking.headcount.households)}
          />
        </ListCard>
      )}
    </Section>
  );
}

/** The gift table for whoever the host trusts with it, the ledger for `GIFTS` (decision 951). */
function Sagun({ booking, onOpen }: PartProps) {
  const t = useTranslations('gifts.card');
  const { writes, readsLedger, isOpen } = giftsAccess(booking.access.permissions, booking.status);

  if (!writes) {
    return null;
  }

  return (
    <Section
      description={t('description')}
      footer={isOpen ? undefined : t('closed')}
      title={t('title')}
    >
      <ListCard inset="leading" look="inset">
        {isOpen && (
          <ListRow
            leading={<IconTile name="gift" tone="accent" />}
            onPress={() => {
              onOpen('table');
            }}
            pressOpens="page"
            title={t('table')}
          />
        )}
        {readsLedger && (
          <ListRow
            leading={<IconTile name="list" />}
            onPress={() => {
              onOpen('gifts');
            }}
            pressOpens="page"
            title={t('ledger')}
          />
        )}
      </ListCard>
    </Section>
  );
}

/** The host's own: the page from abroad, and the people they trust (decisions 924, 958). */
function HostsOwn({ booking, onOpen }: PartProps) {
  const abroad = useTranslations('abroad.card');
  const people = useTranslations('family.delegates');

  if (booking.access.role !== 'HOST') {
    return null;
  }

  return (
    <Section title={people('hostsOwn')}>
      <ListCard inset="leading" look="inset">
        <ListRow
          leading={<IconTile name="globe" />}
          onPress={() => {
            onOpen('abroad');
          }}
          pressOpens="page"
          subtitle={abroad('short')}
          title={abroad('title')}
        />
        <ListRow
          leading={<IconTile name="team" />}
          onPress={() => {
            onOpen('people');
          }}
          pressOpens="page"
          subtitle={people('description')}
          subtitleLines={2}
          title={people('title')}
          value={String(booking.delegates?.length ?? 0)}
        />
      </ListCard>
    </Section>
  );
}

/**
 * The family's page (doc 22's P2a, doc 23's B5): whose function, where and when in Bikram Sambat,
 * the money for whoever may see it, the headcount, and a tap from each of the family's own pages:
 * payments and receipts, households, the gift table and ledger, the page from abroad and the
 * people the host trusts. What a reader may not do isn't offered.
 */
export function FamilyScreen({
  booking,
  updatedAt,
  isFailing,
  onOpen,
  onInvite,
  refreshControl,
}: FamilyScreenProps) {
  const t = useTranslations('family');

  return (
    <PageScroll refreshControl={refreshControl}>
      <FamilyHeader booking={booking}>
        {booking.access.role === 'DELEGATE' && booking.access.name && (
          <Text className="text-sm text-muted">
            {t('asDelegate', { name: booking.access.name })}
          </Text>
        )}
      </FamilyHeader>
      <KeptNotice isFailing={isFailing} updatedAt={updatedAt} />
      <WhereAndWhen booking={booking} />
      <Money booking={booking} onOpen={onOpen} />
      <Guests booking={booking} onInvite={onInvite} onOpen={onOpen} />
      <Sagun booking={booking} onOpen={onOpen} />
      <HostsOwn booking={booking} onOpen={onOpen} />
    </PageScroll>
  );
}
