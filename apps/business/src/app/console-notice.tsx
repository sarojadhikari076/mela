import { attempt, platformAnnouncementsControllerPublish } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { CONSOLE_KEY } from '../features/console/console-queries';
import { NoticeForm } from '../features/console/notice-form';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';

/** A new notice to organisers (decision 1032): a page sheet, as it asks for words in two languages. */
export default function ConsoleNoticeRoute() {
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  return (
    <SheetPage title="New notice">
      <NoticeForm
        onPublish={async (body) => {
          const result = await attempt(() =>
            platformAnnouncementsControllerPublish({ client: api, body }),
          );

          if (!result.ok) {
            return sayProblem(result);
          }

          await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
          toast.show({ variant: 'success', label: 'Notice published' });
          router.back();

          return null;
        }}
      />
    </SheetPage>
  );
}
