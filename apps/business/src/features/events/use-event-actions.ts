import {
  attempt,
  eventLifecycleControllerArchive,
  eventLifecycleControllerCancel,
  eventLifecycleControllerPublish,
  eventLifecycleControllerUnpublish,
  refundRunsControllerRetry,
  refundRunsControllerStart,
} from '@mela/api-client';
import type { EventView, RefundRun } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';

import { homeKey } from '../../shared/home-key';
import { useProblem } from '../../shared/problem';
import { api } from '../../shared/session';

import type { EventAction } from './event-screen';
import { eventsKey } from './events-query';

const REQUESTS = {
  PUBLISH: eventLifecycleControllerPublish,
  UNPUBLISH: eventLifecycleControllerUnpublish,
  CANCEL: eventLifecycleControllerCancel,
  ARCHIVE: eventLifecycleControllerArchive,
} as const;

/** The event changed since it was read: the API answers 412 (doc 08's If-Match). */
const CHANGED_ELSEWHERE = 412;

type Request = Parameters<typeof attempt<unknown>>[0];

/**
 * An event's lifecycle and its refund run (doc 07), each asked about first as the dashboard
 * asks, sent with the event's version, and said in a toast; the events and Home read again after.
 */
export function useEventActions(
  organizationId: string,
  event: EventView,
  run: RefundRun | undefined,
) {
  const t = useTranslations('events');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const [isBusy, setIsBusy] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const path = { orgId: organizationId, eventId: event.id };

  async function send(request: Request, done: string) {
    setIsBusy(true);
    const result = await attempt(request);

    setIsBusy(false);

    if (!result.ok) {
      toast.show({
        variant: 'danger',
        label: result.status === CHANGED_ELSEWHERE ? t('conflict') : sayProblem(result),
      });
      return;
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: eventsKey(organizationId) }),
      queryClient.invalidateQueries({ queryKey: homeKey(organizationId) }),
    ]);
    toast.show({ variant: 'success', label: done });
  }

  const ask = (title: string, body: string, confirm: string, onYes: () => void) => {
    Alert.alert(title, body, [
      { text: t('keepEvent'), style: 'cancel' },
      { text: confirm, style: 'destructive', onPress: onYes },
    ]);
  };

  const cancel = () => {
    void send(
      () =>
        REQUESTS.CANCEL({
          client: api,
          path,
          headers: { 'If-Match': String(event.version) },
        }),
      t('done.CANCEL'),
    );
  };

  return {
    isBusy,
    /**
     * Cancelling asks for the event's name to be typed, as the dashboard does (decision 1063): it
     * reaches every buyer, and a phone shouldn't be the easier place to do it by mistake.
     */
    cancelDialog: {
      isOpen: isCancelling,
      title: t('confirm.CANCEL.title'),
      description: t('confirm.CANCEL.body'),
      phrase: event.name,
      label: t('typeName', { name: event.name }),
      confirm: t('confirm.CANCEL.confirm'),
      cancel: t('keepEvent'),
      onConfirm: () => {
        setIsCancelling(false);
        cancel();
      },
      onClose: () => {
        setIsCancelling(false);
      },
    },
    onAction: (action: EventAction) => {
      if (action === 'CANCEL') {
        setIsCancelling(true);

        return;
      }

      const words =
        action === 'PUBLISH'
          ? { title: t('publish.title'), body: t('publish.body'), confirm: t('publish.confirm') }
          : {
              title: t(`confirm.${action}.title`),
              body: t(`confirm.${action}.body`),
              confirm: t(`confirm.${action}.confirm`),
            };

      ask(words.title, words.body, words.confirm, () => {
        void send(
          () =>
            REQUESTS[action]({
              client: api,
              path,
              headers: { 'If-Match': String(event.version) },
            }),
          t(`done.${action}`),
        );
      });
    },
    onRefundEveryone: () => {
      if (!run) {
        return;
      }

      const amount = formatMoney(run.remaining);

      ask(
        t('refundRun.confirm.title', { amount }),
        t('refundRun.confirm.body', { count: run.remainingOrders }),
        t('refundRun.confirm.refund', { amount }),
        () => {
          void send(
            () => refundRunsControllerStart({ client: api, path }),
            t('refundRun.titleRunning'),
          );
        },
      );
    },
    onRetryRefunds: () => {
      void send(
        () => refundRunsControllerRetry({ client: api, path }),
        t('refundRun.titleRunning'),
      );
    },
  };
}
