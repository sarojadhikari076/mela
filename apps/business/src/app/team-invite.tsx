import { invitationsControllerInvite } from '@mela/api-client';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { InviteForm } from '../features/team/invite-form';
import { roleOptions } from '../features/team/role-options';
import { useTeamCall } from '../features/team/use-team-call';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/** Settings › Team › Invite someone (decision 1018), as a fitted sheet. */
export default function TeamInviteRoute() {
  const t = useTranslations('team');
  const roles = useTranslations('roles');
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const call = useTeamCall(organisation?.id ?? '');

  if (organisation === null) {
    return <SheetWaiting />;
  }

  return (
    <FormSheet title={t('invite.title')}>
      <InviteForm
        onSend={async (body) => {
          const problem = await call(
            () =>
              invitationsControllerInvite({
                client: api,
                path: { orgId: organisation.id },
                body,
              }),
            t('invite.sent', { email: body.email }),
            { isQuiet: true },
          );

          if (problem === null) {
            router.back();
          }

          return problem;
        }}
        roles={roleOptions(organisation.role, organisation.offers, { team: t, roles })}
      />
    </FormSheet>
  );
}
