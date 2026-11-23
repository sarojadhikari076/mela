import type { PublicQuote } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FormField, Notice } from '@mela/native/ui/form-field';
import { Notice as InfoNotice } from '@mela/native/ui/notice';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';
import { LinkPageState, PageScroll, type LinkProblem } from '../../shared/page-frame';

import { QuoteLines, QuoteTerms, QuoteWhen } from './quote-parts';

export type QuoteScreenProps = {
  quote: PublicQuote | undefined;
  problem: LinkProblem;
  onRetry: () => void;
  /** Texts the code; a problem to show, or null once it's on its way. */
  onRequestCode: () => Promise<string | null>;
  /** Accepts with the code; a problem to show, or null once accepted. */
  onAccept: (code: string) => Promise<string | null>;
};

type AcceptProps = Pick<QuoteScreenProps, 'onRequestCode' | 'onAccept'> & { ending: string };

/**
 * Accepting: a code to the number the venue has for the family, then the six digits typed back,
 * so the link alone accepts nothing. The code step offers another code, as the SMS can be slow.
 */
function Accept({ ending, onRequestCode, onAccept }: AcceptProps) {
  const t = useTranslations('quote');
  const words = useFunctionWords();
  const [isCodeSent, setCodeSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const { control, getValues, setError } = useForm({ defaultValues: { code: '' } });

  const run = async (call: () => Promise<string | null>, then?: () => void) => {
    setBusy(true);
    setProblem(null);

    const refused = await call();

    setBusy(false);
    setProblem(refused);

    if (refused === null) {
      then?.();
    }
  };

  const accept = () => {
    const code = getValues('code').replace(/\s/g, '');

    if (!/^\d{6}$/.test(code)) {
      setError('code', { message: t('codeError') });
      return;
    }

    void run(() => onAccept(code));
  };

  return (
    <View className="gap-3">
      {problem !== null && <Notice status="danger" title={problem} />}
      {isCodeSent ? (
        <>
          <FormField
            autoFocus
            control={control}
            kind="code"
            label={t('code')}
            name="code"
            onReturn={{ send: accept }}
          />
          <Button isDisabled={isBusy} onPress={accept} size="lg">
            {t('confirmAccept')}
          </Button>
          <Button isDisabled={isBusy} onPress={() => void run(onRequestCode)} variant="ghost">
            {t('sendAgain')}
          </Button>
        </>
      ) : (
        <>
          <Button
            isDisabled={isBusy}
            onPress={() =>
              void run(onRequestCode, () => {
                setCodeSent(true);
              })
            }
            size="lg"
          >
            {t('accept')}
          </Button>
          <Text className="text-center text-xs text-muted">
            {t('codeWillGo', { ending: words.digits(ending) })}
          </Text>
        </>
      )}
    </View>
  );
}

type DecisionProps = Pick<QuoteScreenProps, 'onRequestCode' | 'onAccept'> & { quote: PublicQuote };

/** Where the quote stands: accepted, replaced or closed; and for an open one, accepting it. */
function Decision({ quote, onRequestCode, onAccept }: DecisionProps) {
  const t = useTranslations('quote');

  if (quote.status === 'ACCEPTED') {
    return <InfoNotice icon="checkCircle" title={t('accepted')} tone="success" />;
  }

  if (quote.status !== 'OPEN') {
    return (
      <InfoNotice icon="info" title={t(quote.status === 'REPLACED' ? 'replaced' : 'closed')} />
    );
  }

  return quote.phoneEnding === null ? (
    <InfoNotice icon="info" title={t('noPhone')} />
  ) : (
    <Accept ending={quote.phoneEnding} onAccept={onAccept} onRequestCode={onRequestCode} />
  );
}

/**
 * A palace's quote for a family (doc 22's P1e) in Mela, opened from the venue's SMS, WhatsApp or
 * Viber link: the hall, the day in Bikram Sambat, every line, one all-in total with the VAT inside
 * it, the advance and the terms; then accepting it with a code to the family's own number.
 */
export function QuoteScreen({ quote, problem, onRetry, ...actions }: QuoteScreenProps) {
  const t = useTranslations('quote');

  if (quote === undefined) {
    return (
      <LinkPageState
        icon="quote"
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
      <View className="gap-1">
        <Text className="text-sm text-muted">{t('from', { venue: quote.venueName })}</Text>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-foreground"
        >
          {t('title', { family: quote.familyName })}
        </Text>
      </View>
      <QuoteWhen quote={quote} />
      <QuoteLines quote={quote} />
      <QuoteTerms quote={quote} />
      <Decision quote={quote} {...actions} />
    </PageScroll>
  );
}
