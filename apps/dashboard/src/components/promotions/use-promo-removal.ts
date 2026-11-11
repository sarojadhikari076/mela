'use client';

import { toast } from '@heroui/react';
import { attempt, promoCodesControllerRemove } from '@mela/api-client';
import type { PromoCodeView } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

export type PromoRemovalArgs = { organizationId: string; eventId: string };

/**
 * Deletes a code nobody has used. Resolves to what went wrong, in the account's language, or null
 * once it is gone, which is the shape `ConfirmDialog` keeps itself open on.
 */
export function usePromoRemoval({ organizationId, eventId }: PromoRemovalArgs) {
  const router = useRouter();
  const t = useTranslations('promotions');
  const sayProblem = useProblem();

  return async function remove({ id, code }: PromoCodeView): Promise<string | null> {
    const result = await attempt(() =>
      promoCodesControllerRemove({
        client: browserApi,
        path: { orgId: organizationId, eventId, promoCodeId: id },
      }),
    );

    if (!result.ok) {
      return sayProblem(result);
    }

    toast.success(t('deleted', { code }));
    router.refresh();

    return null;
  };
}
