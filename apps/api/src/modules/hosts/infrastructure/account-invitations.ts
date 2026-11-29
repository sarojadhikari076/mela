import type { AccountInvitation, LookupContact, OccasionStatus } from '@mela/contracts';
import { Injectable, Module } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';

import { INVITED_FUNCTION, invitedFunctionOf, OPEN_TO_FAMILY } from '../../occasions/index.js';
import { inviteLinkOf, signInvite } from '../domain/invite-token.js';

/** More than anyone is invited to at once; the soonest are the ones that matter. */
const MOST_LISTED = 200;

type Listed = { status: OccasionStatus; invitation: AccountInvitation };

/** Still to come first, the soonest first, then those with no day yet; done after, newest first. */
function bySoonest(a: Listed, b: Listed): number {
  const rank = ({ status, invitation }: Listed) =>
    status !== 'PLANNING' ? 2 : invitation.function.date === null ? 1 : 0;
  const [left, right] = [rank(a), rank(b)];

  if (left !== right) {
    return left - right;
  }

  const order = (a.invitation.function.date ?? '').localeCompare(b.invitation.function.date ?? '');

  return left === 2 ? -order : order;
}

/**
 * The invitations a Mela account has (ADR 0015): every live household, on a function not called
 * off and still the family's (decision 1118), whose mobile or address is one the account proved,
 * with its own link and key, as the family would have sent it. Read across functions by those
 * contacts alone, as a household's link finds its function, so an account sees only what was sent
 * to it. For `buyers`, which knows what an account has proved.
 */
@Injectable()
export class AccountInvitations {
  constructor(
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
  ) {}

  async of(contacts: readonly LookupContact[]): Promise<AccountInvitation[]> {
    const phones = contacts.flatMap((contact) => ('phone' in contact ? [contact.phone] : []));
    const emails = contacts.flatMap((contact) => ('email' in contact ? [contact.email] : []));

    if (phones.length === 0 && emails.length === 0) {
      return [];
    }

    const rows = await this.prisma.household.findMany({
      where: {
        removedAt: null,
        OR: [{ phone: { in: phones } }, { email: { in: emails } }],
        occasion: { status: { not: 'CANCELLED' }, ...OPEN_TO_FAMILY },
      },
      select: {
        id: true,
        name: true,
        invited: true,
        rsvpCount: true,
        invitedAt: true,
        invitedVia: true,
        occasion: INVITED_FUNCTION,
      },
      orderBy: { createdAt: 'desc' },
      take: MOST_LISTED,
    });
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const webUrl = this.env.get('WEB_URL');

    return rows
      .flatMap(({ id, name, invited, rsvpCount, invitedAt, invitedVia, occasion }): Listed[] =>
        occasion
          ? [
              {
                status: occasion.status,
                invitation: {
                  householdId: id,
                  link: inviteLinkOf(webUrl, id, secret),
                  token: signInvite(id, secret),
                  householdName: name,
                  invited,
                  rsvp: rsvpCount,
                  function: invitedFunctionOf(occasion),
                  sentAt: invitedAt?.toISOString() ?? null,
                  sentVia: invitedVia,
                },
              },
            ]
          : [],
      )
      .toSorted(bySoonest)
      .map(({ invitation }) => invitation);
  }
}

/** Hands `buyers` the reader, without the guest list's routes or anything else of `hosts`. */
@Module({ providers: [AccountInvitations], exports: [AccountInvitations] })
export class AccountInvitationsModule {}
