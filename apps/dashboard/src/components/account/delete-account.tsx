'use client';

import { TrashBin } from '@gravity-ui/icons';
import { Button, Card, Heading, Input, Label, Paragraph, TextField } from '@heroui/react';
import { attempt, meControllerRemove } from '@mela/api-client';
import { accountDeletionBlockersSchema, phoneOfStandIn } from '@mela/contracts';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

type DeleteAccountProps = { email: string };

const digitsOf = (value: string) => value.replace(/\D/g, '');

/**
 * Whether what was typed is this mobile, with or without its country's code (one to three
 * digits), spaces or a plus.
 */
function isSameMobile(typed: string, mobile: string): boolean {
  const typedDigits = digitsOf(typed);
  const mobileDigits = digitsOf(mobile);

  return typedDigits.length >= mobileDigits.length - 3 && mobileDigits.endsWith(typedDigits);
}

/**
 * Deleting your own account (decision 767), behind the address typed back, or the mobile for an
 * account made by a texted code, whose address is a stand-in nobody knows (decision 1123). The
 * API refuses while you alone own an organisation with something still to come, and the sheet
 * names each one.
 */
export function DeleteAccount({ email }: DeleteAccountProps) {
  const t = useTranslations('accountPage.delete');
  const sayProblem = useProblem();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const mobile = phoneOfStandIn(email);
  const matches = mobile
    ? isSameMobile(typed, mobile)
    : typed.trim().toLowerCase() === email.toLowerCase();

  async function remove() {
    setIsPending(true);
    setProblem(null);

    const result = await attempt(() =>
      meControllerRemove({
        client: browserApi,
        // The stand-in is what the API compares, once the mobile typed back has matched it.
        body: { confirmEmail: mobile ? email : typed.trim() },
      }),
    );

    if (result.ok) {
      // The session went with the account, so the server sends any page back to sign in.
      router.replace('/sign-in');
      router.refresh();
      return;
    }

    setIsPending(false);

    const blockers = accountDeletionBlockersSchema.safeParse(result.meta);

    setProblem(
      blockers.success
        ? `${t('blocked')} ${blockers.data.organizations.map(({ name }) => name).join(' · ')}`
        : sayProblem(result),
    );
  }

  return (
    <Card className="gap-3 border border-danger/40 p-5 shadow-none">
      <Heading className="text-base font-semibold" level={2}>
        {t('title')}
      </Heading>
      <Paragraph className="text-muted" size="sm">
        {t('description')}
      </Paragraph>
      <Button
        className="self-start"
        variant="danger-soft"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <TrashBin aria-hidden />
        {t('open')}
      </Button>
      {isOpen && (
        <ConfirmSheet
          cancel={t('cancel')}
          confirm={t('confirm')}
          isConfirmDisabled={!matches}
          isPending={isPending}
          status="danger"
          title={t('question')}
          onClose={() => {
            setIsOpen(false);
            setTyped('');
            setProblem(null);
          }}
          onConfirm={() => {
            void remove();
          }}
        >
          <Paragraph>{t('body')}</Paragraph>
          {problem && <Problem message={problem} />}
          <TextField
            fullWidth
            autoComplete="off"
            type={mobile ? 'tel' : 'email'}
            value={typed}
            onChange={setTyped}
          >
            <Label>{mobile ? t('mobile') : t('email')}</Label>
            <Input inputMode={mobile ? 'tel' : 'email'} placeholder={mobile ?? email} />
          </TextField>
        </ConfirmSheet>
      )}
    </Card>
  );
}
