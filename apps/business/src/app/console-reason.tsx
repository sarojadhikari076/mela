import { useLocalSearchParams, useRouter } from 'expo-router';

import { ACTIONS, actionOf } from '../features/console/console-actions';
import { ReasonForm } from '../features/console/reason-form';
import { useConsoleAction } from '../features/console/use-console-action';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/**
 * The console's reason or reference for an action (decision 1029), a sheet as tall as what it
 * asks: why a listing is declined or an event taken down, the wallet's or the bank's reference.
 */
export default function ConsoleReasonRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    action: string;
    id: string;
    subject: string;
    value?: string;
  }>();
  const action = actionOf(params.action);
  const { run } = useConsoleAction();
  const copy = action === null ? null : ACTIONS[action];

  if (action === null || copy?.reason === undefined) {
    return <SheetWaiting />;
  }

  return (
    <FormSheet title={copy.title(params.subject)}>
      <ReasonForm
        copy={{ ...copy, reason: copy.reason }}
        onSend={async (reason) => {
          const problem = await run(
            action,
            { id: params.id, subject: params.subject, value: params.value },
            reason,
          );

          if (problem === null) {
            router.back();
          }

          return problem;
        }}
      />
    </FormSheet>
  );
}
