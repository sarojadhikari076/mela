import { attempt, boxOfficeControllerSell } from '@mela/api-client';
import {
  boxOfficeSaleSchema,
  type BoxOfficeSale,
  type BoxOfficeSaleInputValues,
} from '@mela/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';

import { useProblem } from '../../shared/problem';
import { api } from '../../shared/session';

import { boxOfficeKey } from './box-office-query';

/** The refusals a seller is told in their own words (doc 08's box office); the rest keep the API's. */
const SALE_PROBLEMS = [
  'ALLOCATION_SOLD_OUT',
  'BOX_OFFICE_CLOSED',
  'INSUFFICIENT_CAPACITY',
  'NOT_ALLOCATED',
  'PHONE_NOT_TEXTABLE',
  'SMS_UNAVAILABLE',
] as const;

const isSaleProblem = (code: string | null): code is (typeof SALE_PROBLEMS)[number] =>
  SALE_PROBLEMS.some((known) => known === code);

/**
 * Sells at one event (decision 456): the sale, after which what is left and the takings are read
 * again, or why not. A sale that never reached Mela says so; trying again sends the same key, so
 * it can't sell twice.
 */
export function useSell(organizationId: string, eventId: string) {
  const t = useTranslations('boxOffice');
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  return async (body: BoxOfficeSaleInputValues): Promise<BoxOfficeSale | string> => {
    const result = await attempt(() =>
      boxOfficeControllerSell({ client: api, path: { orgId: organizationId, eventId }, body }),
    );

    if (!result.ok) {
      if (isSaleProblem(result.code)) {
        return t(`problems.${result.code}`);
      }

      return result.code === null && result.status === null ? t('unreachable') : sayProblem(result);
    }

    void queryClient.invalidateQueries({ queryKey: boxOfficeKey(organizationId) });

    return boxOfficeSaleSchema.parse(result.data);
  };
}
