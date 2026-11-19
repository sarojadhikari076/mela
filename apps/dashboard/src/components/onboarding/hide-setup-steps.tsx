'use client';

import { Eye, EyeSlash } from '@gravity-ui/icons';
import { Button, toast } from '@heroui/react';
import { attempt, readinessControllerSetVisibility } from '@mela/api-client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

/** Sets whether this member sees the setup steps (decision 765). */
function useSetupStepsVisibility(organizationId: string) {
  const router = useRouter();
  const sayProblem = useProblem();
  const [isPending, setIsPending] = useState(false);

  async function setHidden(hidden: boolean): Promise<boolean> {
    setIsPending(true);

    const result = await attempt(() =>
      readinessControllerSetVisibility({
        client: browserApi,
        path: { orgId: organizationId },
        body: { hidden },
      }),
    );

    setIsPending(false);

    if (!result.ok) {
      toast.danger(sayProblem(result));
      return false;
    }

    router.refresh();
    return true;
  }

  return { isPending, setHidden };
}

type HideSetupStepsProps = { organizationId: string };

/** Hides the card for this member only, with a way straight back. */
export function HideSetupSteps({ organizationId }: HideSetupStepsProps) {
  const t = useTranslations('getStarted');
  const { isPending, setHidden } = useSetupStepsVisibility(organizationId);

  return (
    <Button
      className="shrink-0"
      isPending={isPending}
      size="sm"
      variant="tertiary"
      onPress={() => {
        void setHidden(true).then((isHidden) => {
          if (isHidden) {
            const id = toast(t('hidden'), {
              actionProps: {
                children: t('undo'),
                onPress: () => {
                  toast.close(id);
                  void setHidden(false);
                },
              },
            });
          }
        });
      }}
    >
      <EyeSlash aria-hidden />
      {t('hide')}
    </Button>
  );
}

/** Brings the home's setup steps back for a member who hid them, from Settings › General. */
export function ShowSetupSteps({ organizationId }: HideSetupStepsProps) {
  const t = useTranslations('getStarted');
  const { isPending, setHidden } = useSetupStepsVisibility(organizationId);

  return (
    <Button
      className="self-start"
      isPending={isPending}
      size="sm"
      variant="tertiary"
      onPress={() => {
        void setHidden(false);
      }}
    >
      <Eye aria-hidden />
      {t('show')}
    </Button>
  );
}
