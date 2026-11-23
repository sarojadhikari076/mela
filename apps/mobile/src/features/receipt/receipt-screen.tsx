import type { PublicReceipt } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { QuickActions } from '@mela/native/ui/quick-actions';
import { Card, Separator } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { LinkPageState, PageScroll, type LinkProblem } from '../../shared/page-frame';

export type ReceiptScreenProps = {
  receipt: PublicReceipt | undefined;
  problem: LinkProblem;
  onRetry: () => void;
  onShare: () => void;
};

type ReceiptCardProps = { receipt: PublicReceipt };

/**
 * The receipt as the venue issued it (decision 723), in the family's language: a void across the
 * top if it was voided, the venue, its number, both calendars, the amount in figures and words,
 * each line, and the venue's notice.
 */
function ReceiptCard({ receipt }: ReceiptCardProps) {
  return (
    <>
      {receipt.voided && (
        <View
          className="rounded-2xl bg-danger-soft px-4 py-3"
          style={{ borderCurve: 'continuous' }}
        >
          <Text className="text-base font-semibold text-danger">{receipt.voided}</Text>
        </View>
      )}
      <View className="gap-1">
        <Text className="text-sm text-muted">{receipt.venueName}</Text>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-foreground"
        >
          {`${receipt.title} ${receipt.number}`}
        </Text>
        <Text className="text-base text-foreground">{receipt.issuedBs}</Text>
        <Text className="text-sm text-muted">{receipt.issuedAd}</Text>
      </View>
      <Card className="gap-1 p-4">
        <Text
          adjustsFontSizeToFit
          className="text-[32px] font-semibold text-foreground tabular-nums"
          numberOfLines={1}
        >
          {receipt.amount}
        </Text>
        <Text className="text-sm text-muted">{receipt.amountInWords}</Text>
      </Card>
      <Card className="gap-3 p-4">
        {receipt.rows.map(({ label, value }, index) => (
          <View key={label} className="gap-3">
            {index > 0 && <Separator />}
            {/* A receipt's lines can run long, such as the function's day: the value wraps. */}
            <View className="flex-row justify-between gap-4">
              <Text className="max-w-[45%] text-sm text-muted">{label}</Text>
              <Text className="flex-1 text-right text-sm font-medium text-foreground">{value}</Text>
            </View>
          </View>
        ))}
      </Card>
      <Text className="text-sm text-muted">{receipt.notice}</Text>
    </>
  );
}

/**
 * A venue's receipt in Mela (doc 22's P1f, decision 725), opened from the family's payments or
 * from the SMS or WhatsApp link the venue sent; kept on the phone, so it opens with no signal.
 */
export function ReceiptScreen({ receipt, problem, onRetry, onShare }: ReceiptScreenProps) {
  const t = useTranslations('receipt');

  if (receipt === undefined) {
    return (
      <LinkPageState
        icon="receipt"
        onRetry={onRetry}
        problem={problem}
        refusedHint={t('missing')}
        refusedTitle={t('title')}
        unreachableTitle={t('unreachable')}
      />
    );
  }

  return (
    <PageScroll>
      <ReceiptCard receipt={receipt} />
      <QuickActions
        actions={[{ id: 'share', icon: 'share', label: t('share'), onPress: onShare }]}
      />
    </PageScroll>
  );
}
