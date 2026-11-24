import type { OrganizationRole } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { invitationsQuery, membersQuery } from '../features/team/team-query';
import { TeamScreen } from '../features/team/team-screen';
import { useTeamMenus } from '../features/team/use-team-menus';
import { useActiveOrganisation } from '../shared/organisations';
import { useCurrentSession } from '../shared/session';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;

/** Settings › Team (decision 1018): the members and invitations, read a page at a time. */
export default function TeamRoute() {
  const t = useTranslations('team');
  const router = useRouter();
  const { user } = useCurrentSession();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<OrganizationRole | null>(null);
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const members = useInfiniteQuery({
    ...membersQuery(orgId, q, role),
    enabled,
    // A new search or role keeps the last answer on screen until its own arrives (1015).
    placeholderData: keepPreviousData,
  });
  const invitations = useQuery({ ...invitationsQuery(orgId), enabled });
  const pull = usePull(() => Promise.all([members.refetch(), invitations.refetch()]));
  const menus = useTeamMenus(orgId);

  if (organisation === null || user === null) {
    return null;
  }

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <TeamScreen
        actorRole={organisation.role}
        actorUserId={user.id}
        failed={members.isError}
        hasMore={members.hasNextPage}
        invitationActions={menus.invitationActions}
        invitations={invitations.data}
        isRefreshing={pull.isRefreshing}
        memberActions={menus.memberActions}
        members={members.data?.pages.flatMap(({ items }) => items)}
        onInvitation={menus.openInvitation}
        onInvite={() => {
          router.push('/team-invite');
        }}
        onMember={menus.openMember}
        onMore={() => {
          if (!members.isFetchingNextPage) {
            void members.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void members.refetch();
        }}
        onRole={setRole}
        onSearch={setSearch}
        role={role}
        search={search}
        timeZone={organisation.timeZone}
        total={members.data?.pages[0]}
      />
    </>
  );
}
