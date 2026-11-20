import { activeMembership } from '@mela/contracts';
import { useRouter } from 'expo-router';

import { OrganisationsSheet } from '../features/organisations/organisations-sheet';
import { useSwitchOrganisation } from '../shared/organisations';
import { useCurrentSession } from '../shared/session';

/** The account's organisations as a sheet over the tabs, from the header's name. */
export default function OrganisationsRoute() {
  const router = useRouter();
  const { user } = useCurrentSession();
  const switchTo = useSwitchOrganisation();

  if (user === null) {
    return null;
  }

  return (
    <OrganisationsSheet
      activeId={activeMembership(user)?.id ?? null}
      memberships={user.memberships}
      onSwitch={(organizationId) => {
        switchTo.mutate(organizationId, {
          onSuccess: () => {
            router.dismissTo('/');
          },
        });
      }}
      switchingTo={switchTo.isPending ? switchTo.variables : null}
    />
  );
}
