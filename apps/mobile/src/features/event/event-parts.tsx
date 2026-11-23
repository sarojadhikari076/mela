import type { PublicEvent } from '@mela/contracts';
import { eventWhen } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { ClampedText } from '@mela/native/ui/clamped-text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { PressableFeedback } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { EventImage } from '../../shared/event-image';
import { useCardDate } from '../../shared/event-words';

type EventProps = { event: PublicEvent };

type HeadingProps = EventProps & { onOrganiser: () => void };

/** Under the artwork: when, in the accent, then the name, then who's putting it on. */
export function EventHeading({ event, onOrganiser }: HeadingProps) {
  const t = useTranslations('event');
  const cardDate = useCardDate();

  return (
    <View className="gap-2">
      <Text className="text-[15px] font-semibold text-accent">{cardDate(event)}</Text>
      <Text
        accessibilityRole="header"
        className="text-[28px] font-bold leading-[34px] text-foreground"
      >
        {event.name}
      </Text>
      <PressableFeedback accessibilityRole="link" className="self-start" onPress={onOrganiser}>
        <Text className="text-base text-muted">
          {t('by')} <Text className="font-semibold text-foreground">{event.organiserName}</Text>
        </Text>
      </PressableFeedback>
    </View>
  );
}

type FactsProps = EventProps & { onWhere: () => void };

/** When, with Nepal's date beside it there; where, a tap from the venue; and any age limit. */
export function EventFacts({ event, onWhere }: FactsProps) {
  const t = useTranslations('event');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const when = eventWhen(event.startsAt, { timeZone: event.timezone, language });

  return (
    <ListCard inset="leading" look="inset">
      <ListRow
        leading={<IconTile name="calendar" />}
        subtitle={when.also ?? undefined}
        title={when.text}
        titleLines={2}
      />
      <ListRow
        leading={<IconTile name="location" />}
        onPress={onWhere}
        subtitle={[event.venueAddress, event.city].filter(Boolean).join(', ')}
        subtitleLines={2}
        title={event.venueName}
      />
      {event.minimumAge !== null && (
        <ListRow
          leading={<IconTile name="person" />}
          subtitle={t('idChecked')}
          title={t('ageAndOver', { age: event.minimumAge })}
        />
      )}
    </ListCard>
  );
}

type LineupProps = EventProps & { onArtist: (slug: string) => void };

/** Who's on, in billing order, each a tap from their own page. */
export function Lineup({ event, onArtist }: LineupProps) {
  const t = useTranslations('event');

  if (event.lineup.length === 0) {
    return null;
  }

  return (
    <Section title={t('lineup')}>
      <View className="flex-row flex-wrap gap-2">
        {event.lineup.map((artist) => (
          <PressableFeedback
            accessibilityRole="link"
            animation={{ scale: { value: 0.96 } }}
            key={artist.slug}
            onPress={() => {
              onArtist(artist.slug);
            }}
          >
            {/* 44 points to tap; the 36-point avatar sits 4 points in on every side of its end. */}
            <View className="h-11 flex-row items-center gap-2.5 rounded-full bg-surface pl-1 pr-4">
              <InitialsAvatar name={artist.name} size="sm" />
              <Text className="text-[15px] font-medium text-foreground">{artist.name}</Text>
            </View>
          </PressableFeedback>
        ))}
      </View>
    </Section>
  );
}

/** Lines of the description shown before "More": enough to decide, short of a wall of text. */
const FOLDED_LINES = 6;

/** The organiser's own words: the one-line summary, then the description, folded at first. */
export function About({ event }: EventProps) {
  const t = useTranslations('event');

  if (event.summary === '' && event.description === '') {
    return null;
  }

  return (
    <Section title={t('about')}>
      <View className="gap-2">
        {event.summary !== '' && (
          <Text className="text-base font-medium leading-6 text-foreground">{event.summary}</Text>
        )}
        {event.description !== '' && (
          <ClampedText
            className="text-base leading-6 text-muted"
            less={t('less')}
            lines={FOLDED_LINES}
            more={t('more')}
          >
            {event.description}
          </ClampedText>
        )}
      </View>
    </Section>
  );
}

/** The event's refund policy, in the organiser's words when they wrote their own. */
export function Refunds({ event }: EventProps) {
  const t = useTranslations('event');
  const policy = event.refundPolicy;
  const words =
    policy === null
      ? t('refund.ASK')
      : policy === 'CUSTOM'
        ? event.refundPolicyDetails
        : t(`refund.${policy}`);

  return (
    <Section title={t('refunds')}>
      <Text className="text-base leading-6 text-muted">{words}</Text>
    </Section>
  );
}

type OrganiserProps = EventProps & { onOpen: () => void };

/** Who sells the tickets, and the way to everything else they put on. */
export function Organiser({ event, onOpen }: OrganiserProps) {
  const t = useTranslations('event');

  return (
    <Section title={t('organiser')}>
      <ListCard look="inset">
        <ListRow
          leading={
            event.logoImageUrl === null ? (
              <InitialsAvatar name={event.organiserName} />
            ) : (
              <EventImage className="size-10 rounded-full" url={event.logoImageUrl} />
            )
          }
          onPress={onOpen}
          subtitle={t('seeAll')}
          title={event.organiserName}
        />
      </ListCard>
    </Section>
  );
}
