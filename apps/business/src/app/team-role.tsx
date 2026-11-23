import { organizationsControllerChangeRole } from '@mela/api-client';
import { invitableRoleSchema } from '@mela/contracts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { RoleForm } from '../features/team/role-form';
import { roleOptions } from '../features/team/role-options';
import { useTeamCall } from '../features/team/use-team-call';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet, SheetWaiting } from '../shared/sheet-page';

/** Settings › Team › a member › Change role (decision 1018), as a fitted sheet. */
export default function TeamRoleRoute() {
  const t = useTranslations('team');
  const roles = useTranslations('roles');
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; name: string; role: string }>();
  const { organisation } = useActiveOrganisation();
  const call = useTeamCall(organisation?.id ?? '');
  const current = invitableRoleSchema.safeParse(params.role);

  // An owner is never changed here, and a link can't name a role that isn't one.
  if (organisation === null || !current.success) {
    return <SheetWaiting />;
  }

  return (
    <FormSheet title={t('changeRole.title', { name: params.name })}>
      <RoleForm
        onSave={async (role) => {
          const problem = await call(
            () =>
              organizationsControllerChangeRole({
                client: api,
                path: { orgId: organisation.id, memberId: params.id },
                body: { role },
              }),
            t('changeRole.saved', { name: params.name }),
            { isQuiet: true },
          );

          if (problem === null) {
            router.back();
          }

          return problem;
        }}
        role={current.data}
        roles={roleOptions(organisation.role, organisation.offers, { team: t, roles })}
      />
    </FormSheet>
  );
}
