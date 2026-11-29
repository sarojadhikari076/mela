'use client';

import {
  attempt,
  occasionPeopleControllerAddMember,
  occasionPeopleControllerChangeMember,
  occasionPeopleControllerListMembers,
  occasionPeopleControllerRemoveMember,
} from '@mela/api-client';
import { occasionMemberListSchema, type OccasionMember } from '@mela/contracts';

import { browserApi } from '../../../lib/browser-api';
import { useProblem } from '../use-problem';
import { useRead } from '../use-read';

import type { MemberValues } from './member-form';

type Result = Awaited<ReturnType<typeof attempt>>;

/**
 * A function's members for its host (K1.2): the list, and adding, changing and removing a
 * co-host, each saying what went wrong or null once done, and reloading the list after.
 */
export function useMembers(occasionId: string) {
  const problemText = useProblem();
  const path = { occasionId };
  const read = useRead(
    `members:${occasionId}`,
    () => occasionPeopleControllerListMembers({ client: browserApi, path: { occasionId } }),
    (data) => occasionMemberListSchema.parse(data).members,
  );

  const done = (result: Result) => {
    if (!result.ok) {
      return problemText(result);
    }

    read.reload();

    return null;
  };

  return {
    members: read.data ?? ([] as OccasionMember[]),
    add: async ({ name, phone, permissions }: MemberValues) =>
      done(
        await attempt(() =>
          occasionPeopleControllerAddMember({
            client: browserApi,
            path,
            body: { name, phone, country: 'NP', permissions },
          }),
        ),
      ),
    change: async (member: OccasionMember, { name, permissions }: MemberValues) =>
      done(
        await attempt(() =>
          occasionPeopleControllerChangeMember({
            client: browserApi,
            path: { ...path, memberId: member.id },
            body: { name, permissions },
          }),
        ),
      ),
    remove: async (member: OccasionMember) =>
      done(
        await attempt(() =>
          occasionPeopleControllerRemoveMember({
            client: browserApi,
            path: { ...path, memberId: member.id },
          }),
        ),
      ),
  };
}
