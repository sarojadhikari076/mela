import { lookupCodeSchema } from '@mela/contracts';
import {
  ContactFields,
  useContactCode,
  type CodeContact,
  type CodeMode,
  type CodeOutcome,
} from '@mela/native/contact-code';
import { AuthFrame } from '@mela/native/ui/auth-frame';
import { FormField, Notice } from '@mela/native/ui/form-field';
import type { IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Button } from 'heroui-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Edge } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { useCodeWords } from './code-words';

export type ContactCodeFormProps = {
  icon: IconName;
  title: string;
  lead: string;
  /** Where the code went and what it opens, once it's asked for. */
  sentLead: (how: CodeMode, to: string) => string;
  /** Sends a code; the API answers the same whether or not the contact has anything. */
  onSend: (contact: CodeContact) => Promise<CodeOutcome>;
  /** Spends it; what it opens is the caller's to show. */
  onVerify: (contact: CodeContact, code: string) => Promise<CodeOutcome>;
  /** Under the buttons on the first step, such as a way out. */
  footer?: ReactNode;
  edges?: readonly Edge[];
  /** The one way the screen takes, such as a family's page taking only a mobile. */
  only?: CodeMode;
  /** Under the mobile: which number counts, where the screen says it differently. */
  phoneHint?: string;
};

/**
 * An email or a mobile, then the code sent to it: Find my tickets, and proving another contact for
 * the account (decisions 455 and 1033). Six digits by text; six letters and digits by email. The
 * code step names where it went, and goes back to change the contact without losing it.
 */
export function ContactCodeForm({
  icon,
  title,
  lead,
  sentLead,
  onSend,
  onVerify,
  footer,
  edges,
  only,
  phoneHint,
}: ContactCodeFormProps) {
  const t = useTranslations('code');
  const words = useCodeWords();
  const flow = useContactCode({ words, only });
  const [isSent, setIsSent] = useState(false);

  async function send() {
    if (flow.isContactValid() && (await flow.run(() => onSend(flow.contact()))) !== null) {
      flow.markSent();
      setIsSent(true);
    }
  }

  async function verify() {
    const code = lookupCodeSchema.safeParse(flow.getValues('code').replace(/\s/g, ''));

    if (code.success) {
      await flow.run(() => onVerify(flow.contact(), code.data));
    } else {
      flow.setError('code', { message: t('codeError') });
    }
  }

  const mailOrText = flow.mode === 'email' ? 'mail' : 'message';

  return (
    <AuthFrame
      edges={edges}
      isNews={isSent}
      lead={isSent ? sentLead(flow.mode, flow.sentTo) : lead}
      mark={<IconTile name={isSent ? mailOrText : icon} size="lg" />}
      title={isSent ? t('codeTitle') : title}
    >
      <View className="gap-4">
        {flow.problem !== null && <Notice status="danger" title={flow.problem} />}
        {isSent ? (
          <FormField
            autoFocus
            control={flow.control}
            kind="code"
            label={t('code')}
            name="code"
            onReturn={{ send: () => void verify() }}
          />
        ) : (
          <ContactFields
            control={flow.control}
            mode={flow.mode}
            onModeChange={flow.changeMode}
            onSend={() => void send()}
            only={only}
            phoneHint={phoneHint ?? t('phoneHint')}
            words={words}
          />
        )}
      </View>
      <View className="gap-2">
        <Button
          isDisabled={flow.isBusy}
          onPress={() => void (isSent ? verify() : send())}
          size="lg"
        >
          {isSent ? t('verify') : flow.mode === 'email' ? t('sendEmail') : t('sendPhone')}
        </Button>
        {isSent ? (
          <Button
            onPress={() => {
              setIsSent(false);
              flow.clearProblem();
            }}
            size="lg"
            variant="ghost"
          >
            {flow.mode === 'email' ? t('backEmail') : t('backPhone')}
          </Button>
        ) : (
          footer
        )}
      </View>
    </AuthFrame>
  );
}

export type { CodeContact, CodeOutcome } from '@mela/native/contact-code';
