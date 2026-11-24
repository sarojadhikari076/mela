import { meControllerUpdate } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { ProfileForm } from '../features/account/profile-form';
import { useAccountCall } from '../shared/account-call';
import { api, useCurrentSession } from '../shared/session';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/** Settings › Profile: the person's name, as a fitted sheet (decision 598). */
export default function ProfileRoute() {
  const t = useTranslations('profile');
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useCurrentSession();
  const call = useAccountCall();

  if (user === null) {
    return <SheetWaiting />;
  }

  return (
    <FormSheet title={t('title')}>
      <ProfileForm
        email={user.email}
        name={user.name}
        onSend={async (name) => {
          const problem = await call(() => meControllerUpdate({ client: api, body: { name } }));

          if (problem === null) {
            toast.show({ variant: 'success', label: t('saved') });
            router.back();
          }

          return problem;
        }}
      />
    </FormSheet>
  );
}
