import { clockIn, startInstant } from '@mela/buyer-core';
import type { AbroadPage } from '@mela/contracts';
import { LANGUAGE_LOCALES, NEPAL_TIME_ZONE } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { Image } from 'expo-image';
import { Button, Card, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';
import { LinkPageState, PageScroll, type LinkProblem } from '../../shared/page-frame';

import { BlessingForm, type TypedBlessing } from './blessing-form';

/** The phone's own zone, where the relative reading the page is. */
const readerZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

type PageProps = { page: AbroadPage };

/**
 * The day in Bikram Sambat with its AD day, the venue, and the start in Nepal's clock and the
 * reader's own (decision 964), as the page is for relatives in Doha, Tokyo and London.
 */
function AbroadWhen({ page }: PageProps) {
  const t = useTranslations('abroad.page');
  const words = useFunctionWords();
  const locale = LANGUAGE_LOCALES[words.language];
  const zone = readerZone();
  const start =
    page.date !== null && page.startMinute !== null
      ? startInstant(page.date, page.startMinute)
      : null;

  return (
    <ListCard inset="leading" look="inset">
      {page.date !== null && (
        <ListRow
          leading={<IconTile name="calendar" />}
          subtitle={words.ad(page.date)}
          title={words.bs(page.date)}
        />
      )}
      <ListRow leading={<IconTile name="location" />} title={t('at', { venue: page.venueName })} />
      {start && (
        <ListRow
          leading={<IconTile name="clock" />}
          subtitle={
            zone === NEPAL_TIME_ZONE
              ? undefined
              : t('startsHere', { time: clockIn(start, locale, zone) })
          }
          title={t('startsNepal', { time: clockIn(start, locale, NEPAL_TIME_ZONE) })}
        />
      )}
    </ListCard>
  );
}

/**
 * How to send sagun (decision 963): the family's own words and QR, and plainly that the money goes
 * to the family directly. Mela collects and forwards nothing (decisions 663 and 666).
 */
type SagunProps = { sagun: NonNullable<AbroadPage['sagun']> };

function Sagun({ sagun }: SagunProps) {
  const t = useTranslations('abroad.page.sagun');

  return (
    <Section footer={t('direct')} title={t('title')}>
      <Card className="gap-4 p-4">
        {sagun.note !== null && (
          <Text className="text-base text-foreground" selectable>
            {sagun.note}
          </Text>
        )}
        {sagun.qrUrl !== null && (
          // The family's own image, shown at its size on white, as a phone camera reads it best.
          <View className="aspect-square w-full max-w-64 self-center rounded-2xl bg-white p-2">
            <Image
              accessibilityLabel={t('qrAlt')}
              contentFit="contain"
              source={sagun.qrUrl}
              style={{ flex: 1 }}
            />
          </View>
        )}
      </Card>
    </Section>
  );
}

type BlessingsProps = PageProps & { onBless: (blessing: TypedBlessing) => Promise<string | null> };

/** The blessings the family let through, and the form to send one. */
function Blessings({ page, onBless }: BlessingsProps) {
  const t = useTranslations('abroad.page.bless');
  const words = useFunctionWords();

  return (
    <Section description={t('hint')} title={t('title')}>
      <Card className="gap-4 p-4">
        {page.takesBlessings ? (
          <BlessingForm onSend={onBless} />
        ) : (
          <Text className="text-base text-muted">{t('full')}</Text>
        )}
      </Card>
      {page.blessings.length > 0 && (
        <Card className="gap-3 p-4">
          {page.blessings.map((blessing, index) => (
            <Fragment key={`${blessing.at}-${blessing.name}`}>
              {index > 0 && <Separator />}
              <View className="gap-1">
                <Text className="text-base text-foreground">{blessing.message}</Text>
                <Text className="text-sm text-muted">
                  {`${blessing.name} · ${words.dayOf(blessing.at)}`}
                </Text>
              </View>
            </Fragment>
          ))}
        </Card>
      )}
    </Section>
  );
}

export type AbroadScreenProps = {
  page: AbroadPage | undefined;
  problem: LinkProblem;
  onRetry: () => void;
  onWatch: (streamUrl: string) => void;
  onBless: (blessing: TypedBlessing) => Promise<string | null>;
};

/**
 * The page from abroad in Mela (doc 22's P2e, decisions 958 to 964): for relatives who can't come,
 * the function by its family, day, venue and start in their own clock, the family's stream, how
 * to send sagun to the family, and blessings. Public to whoever has the link, showing the least:
 * never money, guests or anyone's number.
 */
export function AbroadScreen({ page, problem, onRetry, onWatch, onBless }: AbroadScreenProps) {
  const t = useTranslations('abroad.page');
  const occasions = useTranslations('family.occasion');

  if (page === undefined) {
    return (
      <LinkPageState
        icon="globe"
        onRetry={onRetry}
        problem={problem}
        refusedHint={t('missingHint')}
        refusedTitle={t('missing')}
        unreachableTitle={t('unreachable')}
      />
    );
  }

  return (
    <PageScroll hasFields>
      <Text
        accessibilityRole="header"
        className="text-[28px] font-bold leading-[34px] text-foreground"
      >
        {t('title', { family: page.familyName, occasion: occasions(page.occasion) })}
      </Text>
      <AbroadWhen page={page} />
      {page.streamUrl === null ? (
        <Text className="text-base text-muted">{t('noStream')}</Text>
      ) : (
        <Button
          onPress={() => {
            if (page.streamUrl !== null) {
              onWatch(page.streamUrl);
            }
          }}
          size="lg"
        >
          {t('watch')}
        </Button>
      )}
      {page.sagun && <Sagun sagun={page.sagun} />}
      <Blessings onBless={onBless} page={page} />
    </PageScroll>
  );
}
