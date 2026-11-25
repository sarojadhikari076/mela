'use client';

import {
  attempt,
  occasionPeopleControllerAddMember,
  occasionPeopleControllerChangeMember,
  occasionPeopleControllerListMembers,
  occasionPeopleControllerRemoveMember,
} from '@mela/api-client';
import { occasionMemberListSchema, type OccasionMember } from '@mela/contracts';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { useProblemText } from '../../lib/use-problem-text';
import { familyHeaders } from '../family/family-session';

import type { MemberValues } from './member-form';

type Result = Awaited<ReturnType<typeof attempt>>;

/**
 * A function's members for its host (K1.2): the list, and adding, changing and removing a
 * co-host, each saying what went wrong or null once done, and reloading the list after.
 */
export function useMembers(occasionId: string, token: string) {
  const problemText = useProblemText();
  const [members, setMembers] = useState<OccasionMember[]>([]);
  const [tries, setTries] = useState(0);
  const headers = familyHeaders(token);
  const path = { occasionId };

  useEffect(() => {
    let isCurrent = true;

    void attempt(() =>
      occasionPeopleControllerListMembers({
        client: browserApi,
        headers: familyHeaders(token),
        path: { occasionId },
      }),
    ).then((result) => {
      if (isCurrent && result.ok) {
        setMembers(occasionMemberListSchema.parse(result.data).members);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [occasionId, token, tries]);

  const done = (result: Result) => {
    if (!result.ok) {
      return problemText(result);
    }

    setTries((count) => count + 1);

    return null;
  };

  return {
    members,
    add: async ({ name, phone, permissions }: MemberValues) =>
      done(
        await attempt(() =>
          occasionPeopleControllerAddMember({
            client: browserApi,
            headers,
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
            headers,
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
            headers,
            path: { ...path, memberId: member.id },
          }),
        ),
      ),
  };
}
