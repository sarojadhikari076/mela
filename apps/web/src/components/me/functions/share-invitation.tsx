'use client';

import { ArrowShapeTurnUpRight } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { attempt, occasionsControllerInviteLink } from '@mela/api-client';
import { inviteLinkSchema, type Occasion } from '@mela/contracts';
import { PendingButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { ShareToApps } from '../../share-to-apps';
import { Panel } from '../ui/panel';
import { useProblem } from '../use-problem';

import { useFunctionWords } from './function-words';

export type ShareInvitationProps = { occasion: Occasion };

/**
 * The function's public invitation (ADR 0015), shared to any chat, group or post: one link that
 * shows the function, never its guests, people or money, with a way to get Mela. The phone's own
 * share sheet where there is one, and the apps Nepali families use otherwise. The link is made the
 * first time it is asked for, so a function nobody shares never has one.
 */
export function ShareInvitation({ occasion }: ShareInvitationProps) {
  const t = useTranslations('functions.invitations');
  const words = useFunctionWords();
  const sayProblem = useProblem();
  const [url, setUrl] = useState<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [isMaking, setMaking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = words.name(occasion);
  const text = (link: string) => t('shareText', { function: name, link });

  /** The phone's own sheet; where there is none, or it refuses, the apps instead. */
  const shareTo = (link: string) => {
    const data = { title: name, text: text(link), url: link };

    if (typeof navigator.share === 'function' && navigator.canShare(data)) {
      // Closing the sheet rejects, which is no error; a refused share shows the apps.
      navigator.share(data).catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          setOpen(true);
        }
      });
    } else {
      setOpen(true);
    }
  };

  const share = async () => {
    if (url !== null) {
      shareTo(url);
      return;
    }

    setMaking(true);
    setProblem(null);

    const result = await attempt(() =>
      occasionsControllerInviteLink({ client: browserApi, path: { occasionId: occasion.id } }),
    );

    setMaking(false);

    if (!result.ok) {
      setProblem(sayProblem(result));
      return;
    }

    const made = inviteLinkSchema.parse(result.data).url;

    setUrl(made);
    shareTo(made);
  };

  return (
    <Panel description={t('shareLead')} title={t('shareTitle')}>
      <PendingButton
        className="self-start"
        icon={ArrowShapeTurnUpRight}
        isPending={isMaking}
        variant="secondary"
        onPress={() => void share()}
      >
        {t('share')}
      </PendingButton>
      {problem && <Problem message={problem} />}
      {isOpen && url !== null && (
        <div className="flex flex-col gap-3">
          <Paragraph className="truncate text-sm text-muted tabular-nums">{url}</Paragraph>
          <ShareToApps isPublic text={text(url)} url={url} />
        </div>
      )}
    </Panel>
  );
}
