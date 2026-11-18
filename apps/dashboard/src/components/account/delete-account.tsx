'use client';

import { TrashBin } from '@gravity-ui/icons';
import { Button, Card, Heading, Input, Label, Paragraph, TextField } from '@heroui/react';
import { attempt, meControllerRemove } from '@mela/api-client';
import { accountDeletionBlockersSchema } from '@mela/contracts';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

type DeleteAccountProps = { email: string };

/**
 * Deleting your own account (decision 767), behind the address typed back. The API refuses while
 * you alone own an organisation with something still to come, and the sheet names each one.
 */
export function DeleteAccount({ email }: DeleteAccountProps) {
  const t = useTranslations('accountPage.delete');
  const sayProblem = useProblem();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  async function remove() {
    setIsPending(true);
    setProblem(null);

    const result = await attempt(() =>
      meControllerRemove({ client: browserApi, body: { confirmEmail: typed.trim() } }),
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
          <TextField fullWidth autoComplete="off" type="email" value={typed} onChange={setTyped}>
            <Label>{t('email')}</Label>
            <Input placeholder={email} />
          </TextField>
        </ConfirmSheet>
      )}
    </Card>
  );
}
