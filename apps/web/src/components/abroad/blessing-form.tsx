'use client';

import {
  Button,
  FieldError,
  Form,
  Input,
  Label,
  Paragraph,
  TextArea,
  TextField,
} from '@heroui/react';
import { abroadControllerBless, attempt } from '@mela/api-client';
import { BLESSING_MESSAGE_MAX_LENGTH, BLESSING_NAME_MAX_LENGTH } from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { BotCheck } from '../bot-check';

const BOT_CHECK_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export type BlessingFormProps = { pageKey: string };

/**
 * A guest's blessing: a name and a few words, past the storefront's bot check when it has one,
 * held for the family to let through (decision 961). Nothing else is asked: no number, no email.
 */
export function BlessingForm({ pageKey }: BlessingFormProps) {
  const t = useTranslations('abroad.page.bless');
  const problemText = useProblemText();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [isChecked, setChecked] = useState(false);
  const [isPending, setPending] = useState(false);
  const [isSent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [botCheckToken, setBotCheckToken] = useState<string | null>(null);
  const resetBotCheck = useRef<(() => void) | null>(null);

  async function send() {
    setChecked(true);

    if (name.trim() === '' || message.trim() === '') {
      return;
    }

    setPending(true);

    const body = {
      name: name.trim(),
      message: message.trim(),
      ...(botCheckToken && { botCheckToken }),
    };
    const result = await attempt(() =>
      abroadControllerBless({ client: browserApi, path: { key: pageKey }, body }),
    );

    setPending(false);
    resetBotCheck.current?.();
    setBotCheckToken(null);

    if (result.ok) {
      setSent(true);
      setProblem(null);
    } else {
      setProblem(problemText(result));
    }
  }

  if (isSent) {
    return (
      <Paragraph role="status" className="text-success-soft-foreground">
        {t('sent')}
      </Paragraph>
    );
  }

  return (
    <Form
      aria-label={t('title')}
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <TextField
        isInvalid={isChecked && name.trim() === ''}
        isRequired
        maxLength={BLESSING_NAME_MAX_LENGTH}
        value={name}
        onChange={setName}
      >
        <Label>{t('name')}</Label>
        <Input autoComplete="name" />
        <FieldError>{t('nameError')}</FieldError>
      </TextField>
      <TextField
        isInvalid={isChecked && message.trim() === ''}
        isRequired
        maxLength={BLESSING_MESSAGE_MAX_LENGTH}
        value={message}
        onChange={setMessage}
      >
        <Label>{t('message')}</Label>
        <TextArea rows={3} />
        <FieldError>{t('messageError')}</FieldError>
      </TextField>
      <BotCheck resetRef={resetBotCheck} siteKey={BOT_CHECK_SITE_KEY} onToken={setBotCheckToken} />
      {problem && <Problem message={problem} />}
      <Button className="self-start" isPending={isPending} type="submit">
        {t('send')}
      </Button>
    </Form>
  );
}
