import {
  attempt,
  ticketLookupsControllerRequest,
  ticketLookupsControllerVerify,
} from '@mela/api-client';
import { ticketLookupResultSchema } from '@mela/contracts';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useLocale } from 'use-intl';

import { FindTicketsScreen } from '../features/tickets/find-tickets-screen';
import type { AccountOrder } from '../features/tickets/ticket-groups';
import { codeProblem, useCodeWords } from '../shared/code-problem';
import { keepOrders } from '../shared/kept-orders';
import { api, useCurrentSession } from '../shared/session';

/** Find my tickets in the app, without an account, as on the web (decision 455). */
export default function FindTicketsRoute() {
  const router = useRouter();
  const language = useLocale();
  const { isSignedIn } = useCurrentSession();
  const [found, setFound] = useState<readonly AccountOrder[] | null>(null);
  const words = useCodeWords();

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <FindTicketsScreen
        found={found}
        isSignedIn={isSignedIn}
        onAgain={() => {
          setFound(null);
        }}
        onOpen={({ code, token }) => {
          router.push({ pathname: '/order/[code]', params: { code, token } });
        }}
        onSend={async (contact) => ({
          problem: codeProblem(
            await attempt(() =>
              ticketLookupsControllerRequest({ client: api, body: { ...contact, language } }),
            ),
            words,
          ),
        })}
        onSignIn={() => {
          router.push('/sign-in');
        }}
        onVerify={async (contact, code) => {
          const result = await attempt(() =>
            ticketLookupsControllerVerify({ client: api, body: { ...contact, code } }),
          );

          if (result.ok) {
            const { orders } = ticketLookupResultSchema.parse(result.data);

            // Kept on the phone, so they're in Tickets next time with no code (decision 1041).
            keepOrders(orders);
            setFound(orders);
          }

          return { problem: codeProblem(result, words) };
        }}
      />
    </>
  );
}
