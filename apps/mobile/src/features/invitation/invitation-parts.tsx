import type { HouseholdInvitation } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Stepper } from '@mela/native/ui/stepper';
import { Button, Card } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

type InvitationProps = { invitation: HouseholdInvitation };

/** Where and when: the day in Bikram Sambat with its AD day, the venue and hall, the shift. */
export function InvitationWhen({ invitation }: InvitationProps) {
  const words = useFunctionWords();
  const { date, venueName, hallName, shiftName, startMinute, endMinute } = invitation;
  const times =
    startMinute !== null && endMinute !== null ? words.shift(startMinute, endMinute) : null;

  return (
    <ListCard inset="leading" look="inset">
      {date !== null && (
        <ListRow
          leading={<IconTile name="calendar" />}
          subtitle={words.ad(date)}
          title={words.bs(date)}
        />
      )}
      <ListRow
        leading={<IconTile name="location" />}
        subtitle={[shiftName, times].filter(Boolean).join(' · ') || undefined}
        title={[venueName, hallName].filter(Boolean).join(', ')}
        titleLines={2}
      />
    </ListCard>
  );
}

type PassProps = { pass: NonNullable<HouseholdInvitation['pass']>; householdName: string };

/**
 * The household's pass for the gate (doc 22's P2c, decision 931): one QR for everyone it invites,
 * scanned once with "how many?", and its code beneath for a cracked screen. Dark on white whatever
 * the theme, as scanners need the contrast; the SVG is Mela's own, drawn by the API.
 */
export function HouseholdPass({ pass, householdName }: PassProps) {
  const t = useTranslations('invitation');

  return (
    <Card className="items-center gap-3 p-5">
      <Text accessibilityRole="header" className="text-lg font-semibold text-foreground">
        {t('passTitle')}
      </Text>
      <View
        accessibilityLabel={t('passQr', { household: householdName })}
        accessibilityRole="image"
        className="aspect-square w-full max-w-72 rounded-2xl bg-white p-3"
        style={{ borderCurve: 'continuous' }}
      >
        <SvgXml height="100%" width="100%" xml={pass.qrSvg} />
      </View>
      <Text className="font-mono text-xl tracking-widest text-foreground" selectable>
        {pass.code}
      </Text>
      <Text className="text-base text-foreground">{t('passAdmits', { admits: pass.admits })}</Text>
      <Text className="text-center text-sm text-muted">{t('passHint')}</Text>
    </Card>
  );
}

type AnswerProps = InvitationProps & {
  /** Sends the count; a problem to show, or null once the family has it. */
  onAnswer: (count: number) => Promise<string | null>;
};

/** How many are coming, from none to all invited, sent with one press, changeable until it closes. */
export function Answer({ invitation, onAnswer }: AnswerProps) {
  const t = useTranslations('invitation');
  const words = useFunctionWords();
  const [count, setCount] = useState(invitation.rsvp ?? invitation.invited);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const [isBusy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);

    const problem = await onAnswer(count);

    setBusy(false);
    setSaid(
      problem === null ? { ok: true, text: t('saved', { count }) } : { ok: false, text: problem },
    );
  };

  return (
    <Card className="gap-4 p-4">
      <View className="flex-row items-center justify-between gap-4">
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-foreground">{t('howMany')}</Text>
          <Text className="text-sm text-muted">{t('upTo', { invited: invitation.invited })}</Text>
        </View>
        <Stepper
          canDecrease={count > 0}
          canIncrease={count < invitation.invited}
          decreaseLabel={t('fewer')}
          increaseLabel={t('more')}
          label={t('howMany')}
          onChange={(direction) => {
            setCount(count + direction);
            setSaid(null);
          }}
          value={count}
        />
      </View>
      {said !== null && (
        <Text className={said.ok ? 'text-sm text-success' : 'text-sm text-danger'}>
          {said.text}
        </Text>
      )}
      <Button isDisabled={isBusy} onPress={() => void send()} size="lg">
        {t('save')}
      </Button>
      {invitation.guaranteeBy !== null && (
        <Text className="text-center text-xs text-muted">
          {t('change', { day: words.bs(invitation.guaranteeBy) })}
        </Text>
      )}
    </Card>
  );
}
