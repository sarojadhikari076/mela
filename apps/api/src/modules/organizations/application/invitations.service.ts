import { randomBytes } from 'node:crypto';

import type {
  InvitationPreview,
  InvitationState,
  InvitationView,
  InviteMemberInput,
  Membership,
} from '@mela/contracts';
import { canGrantRole, INVITATION_VALID_DAYS, isUuid } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { EnvService } from '#core/config/env.service.js';
import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { SignInMethodPolicy, UserDirectory } from '../../identity/index.js';
import { OrganizationLimits } from '../../platform-settings/index.js';
import { invitationIdOf, verifyInvitation } from '../domain/invitation-token.js';
import {
  AlreadyMemberError,
  InvitationAlreadyPendingError,
  InvitationNotFoundError,
  InvitationUnavailableError,
  InvitationWrongAccountError,
  RoleNotAllowedError,
} from '../domain/organization-errors.js';
import { writeInvitationSent } from '../infrastructure/invitation-outbox.js';
import {
  InvitationsRepository,
  type InvitationRecord,
  type NewInvitation,
} from '../infrastructure/invitations.repository.js';
import { OrganizationsRepository } from '../infrastructure/organizations.repository.js';

import { OrganizationsService } from './organizations.service.js';

const EXPIRY_MS = INVITATION_VALID_DAYS * 24 * 60 * 60 * 1_000;
const NONCE_BYTES = 32;
const STATES: Record<string, InvitationState> = { revoked: 'REVOKED', accepted: 'ACCEPTED' };

const newNonce = () => randomBytes(NONCE_BYTES).toString('base64url');

type AcceptArgs = { id: string; email: string };

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: InvitationsRepository,
    private readonly organizations: OrganizationsRepository,
    private readonly users: UserDirectory,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
    private readonly env: EnvService,
    private readonly limits: OrganizationLimits,
    private readonly signIn: SignInMethodPolicy,
    private readonly memberships: OrganizationsService,
  ) {}

  private expiry(): Date {
    return new Date(this.clock.now().getTime() + EXPIRY_MS);
  }

  private stateOf({ status, expiresAt }: InvitationRecord): InvitationState {
    return STATES[status] ?? (expiresAt <= this.clock.now() ? 'EXPIRED' : 'PENDING');
  }

  private async toViews(records: InvitationRecord[]): Promise<InvitationView[]> {
    const inviters = await this.users.findByIds(records.map(({ inviterId }) => inviterId));

    return records.map((record) => ({
      id: record.id,
      email: record.email,
      role: record.role,
      invitedBy: inviters.get(record.inviterId)?.name ?? 'A former team member',
      state: this.stateOf(record),
      expiresAt: record.expiresAt.toISOString(),
    }));
  }

  async invite({ email, role }: InviteMemberInput, actorId: string): Promise<InvitationView> {
    const { organizationId } = this.tenant;
    const actor = await this.organizations.findRole(organizationId, actorId);

    if (!actor || !canGrantRole(actor, role)) {
      throw new RoleNotAllowedError();
    }

    const existing = await this.users.findByEmail(email);

    if (existing && (await this.organizations.findRole(organizationId, existing.id))) {
      throw new AlreadyMemberError();
    }

    const record = await this.createInvitation({
      organizationId,
      inviterId: actorId,
      email,
      role,
      tokenNonce: newNonce(),
      expiresAt: this.expiry(),
    });
    const [view] = await this.toViews([record]);

    if (!view) {
      throw new Error('An invitation was created with no view');
    }

    return view;
  }

  async listPending(): Promise<InvitationView[]> {
    return this.toViews(await this.invitations.listPending(this.tenant.organizationId));
  }

  /** The invitation, its audit entry and the email it queues are one transaction. */
  private async createInvitation(invitation: NewInvitation): Promise<InvitationRecord> {
    const max = await this.limits.limitFor(invitation.organizationId, 'teamMembers');

    try {
      return await this.prisma.$transaction(async (transaction) => {
        await this.limits.assertRoom(transaction, {
          organizationId: invitation.organizationId,
          key: 'teamMembers',
          max,
          count: () =>
            this.invitations.countTeam(transaction, invitation.organizationId, this.clock.now()),
        });

        const record = await this.invitations.insert(transaction, invitation);

        await writeInvitationSent(transaction, record.id);
        await this.audit.record(transaction, {
          organizationId: record.organizationId,
          action: 'INVITATION_SENT',
          targetId: record.id,
          targetLabel: record.email,
          after: { role: invitation.role },
        });

        return record;
      });
    } catch (error) {
      throw isUniqueViolation(error) ? new InvitationAlreadyPendingError() : error;
    }
  }

  /**
   * Held to the rules for sending one: only someone who could grant its role may send it again,
   * and one that had lapsed takes a team place again, so it waits for room as a new one does.
   */
  async resend(id: string): Promise<void> {
    const { organizationId } = this.tenant;
    const invitation = isUuid(id) ? await this.invitations.find(id) : null;

    if (invitation?.organizationId !== organizationId) {
      throw new InvitationNotFoundError();
    }

    if (!canGrantRole(this.tenant.member.role, invitation.role)) {
      throw new RoleNotAllowedError();
    }

    const max = await this.limits.limitFor(organizationId, 'teamMembers');
    const renewed = await this.prisma.$transaction(async (transaction) => {
      if (this.stateOf(invitation) === 'EXPIRED') {
        await this.limits.assertRoom(transaction, {
          organizationId,
          key: 'teamMembers',
          max,
          count: () => this.invitations.countTeam(transaction, organizationId, this.clock.now()),
        });
      }

      const args = { organizationId, id, tokenNonce: newNonce(), expiresAt: this.expiry() };

      if (!(await this.invitations.renew(transaction, args))) {
        return false;
      }

      await writeInvitationSent(transaction, id);
      await this.audit.record(transaction, {
        organizationId,
        action: 'INVITATION_RESENT',
        targetId: id,
        targetLabel: invitation.email,
      });

      return true;
    });

    if (!renewed) {
      throw new InvitationNotFoundError();
    }
  }

  async revoke(id: string): Promise<void> {
    const { organizationId } = this.tenant;
    const revoked =
      isUuid(id) &&
      (await this.prisma.$transaction(async (transaction) => {
        if (!(await this.invitations.revoke(transaction, organizationId, id))) {
          return false;
        }

        await this.audit.record(transaction, {
          organizationId,
          action: 'INVITATION_WITHDRAWN',
          targetId: id,
          targetLabel: await this.invitations.emailOf(transaction, id),
        });

        return true;
      }));

    if (!revoked) {
      throw new InvitationNotFoundError();
    }
  }

  /** The same answer for an unknown link and a tampered one, so neither can be probed. */
  private async fromToken(token: string): Promise<InvitationRecord> {
    const id = invitationIdOf(token);
    const record = id && (await this.invitations.find(id));

    if (
      !record ||
      !verifyInvitation(token, record.tokenNonce, this.env.get('BETTER_AUTH_SECRET'))
    ) {
      throw new InvitationNotFoundError();
    }

    return record;
  }

  async preview(token: string): Promise<InvitationPreview> {
    const record = await this.fromToken(token);
    const inviters = await this.users.findByIds([record.inviterId]);

    return {
      organizationName: record.organizationName,
      inviterName: inviters.get(record.inviterId)?.name ?? 'Someone',
      email: record.email,
      role: record.role,
      state: this.stateOf(record),
    };
  }

  async accept(token: string, user: AcceptArgs): Promise<Membership> {
    const record = await this.fromToken(token);

    if (record.email !== user.email.toLowerCase()) {
      throw new InvitationWrongAccountError();
    }

    if (this.stateOf(record) !== 'PENDING') {
      throw new InvitationUnavailableError();
    }

    if (await this.organizations.findRole(record.organizationId, user.id)) {
      throw new AlreadyMemberError();
    }

    // Every team signs in to the dashboard, the door or Mela Business, none of them by a code, so
    // whatever the role, the account needs a lasting way in first (decision 1058).
    await this.signIn.assertLasting(user.id);

    const max = await this.limits.accountLimit();
    const accepted = await this.prisma.$transaction(async (transaction) => {
      // Joining counts against the person's own limit; the team's place was held by the invitation.
      await this.limits.assertAccountRoom(transaction, user.id, max, () =>
        transaction.member.count({ where: { userId: user.id } }),
      );

      if (!(await this.invitations.accept(transaction, record, user.id))) {
        return false;
      }

      await this.audit.record(transaction, {
        organizationId: record.organizationId,
        action: 'INVITATION_ACCEPTED',
        targetId: record.id,
        targetLabel: record.email,
        after: { role: record.role },
      });

      return true;
    });

    if (!accepted) {
      throw new InvitationUnavailableError();
    }

    const membership = await this.memberships.findMembership(record.organizationId, user.id);

    if (!membership) {
      throw new InvitationUnavailableError();
    }

    return membership;
  }
}
