import { useQueryClient } from '@tanstack/react-query';

import { HomeScreen } from '../features/home/home-screen';
import { auth, ME_QUERY, useCurrentSession } from '../shared/session';

export default function HomeRoute() {
  const queryClient = useQueryClient();
  const { user } = useCurrentSession();

  if (user === null) {
    return null;
  }

  return (
    <HomeScreen
      onSignOut={() => {
        void auth.signOut().then(() => {
          queryClient.clear();
        });
      }}
      onSwitch={(organizationId) => {
        void auth.organization
          .setActive({ organizationId })
          .then(() => queryClient.invalidateQueries({ queryKey: ME_QUERY }));
      }}
      user={user}
    />
  );
}
