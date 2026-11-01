import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { canGrantRole } from '@ticketpulse/contracts';
import type {
  InvitationPreview,
  InvitationState,
  InvitationView,
  InviteMemberInput,
  Membership,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { EnvService } from '../../../core/config/env.service.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { UserDirectory } from '../../identity/index.js';
import { invitationIdOf, verifyInvitation } from '../domain/invitation-token.js';
import {
  AlreadyMemberError,
  InvitationNotFoundError,
  InvitationUnavailableError,
  InvitationWrongAccountError,
  RoleNotAllowedError,
} from '../domain/organization-errors.js';
import {
  InvitationsRepository,
  type InvitationRecord,
} from '../infrastructure/invitations.repository.js';
import { OrganizationsRepository } from '../infrastructure/organizations.repository.js';

const EXPIRY_MS = 7 * 24 * 60 * 60 * 1_000;
const NONCE_BYTES = 32;
const STATES: Record<string, InvitationState> = { revoked: 'REVOKED', accepted: 'ACCEPTED' };

const newNonce = () => randomBytes(NONCE_BYTES).toString('base64url');

@Injectable()
export class InvitationsService {
  constructor(
    private readonly invitations: InvitationsRepository,
    private readonly organizations: OrganizationsRepository,
    private readonly users: UserDirectory,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
    private readonly env: EnvService,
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

    const record = await this.invitations.create({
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

  async resend(id: string): Promise<void> {
    const renewed =
      z.uuid().safeParse(id).success &&
      (await this.invitations.renew(this.tenant.organizationId, id, newNonce(), this.expiry()));

    if (!renewed) {
      throw new InvitationNotFoundError();
    }
  }

  async revoke(id: string): Promise<void> {
    const revoked =
      z.uuid().safeParse(id).success &&
      (await this.invitations.revoke(this.tenant.organizationId, id));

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

  async accept(token: string, user: { id: string; email: string }): Promise<Membership> {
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

    if (!(await this.invitations.accept(record, user.id))) {
      throw new InvitationUnavailableError();
    }

    return {
      id: record.organizationId,
      name: record.organizationName,
      slug: (await this.organizations.findById(record.organizationId))?.slug ?? '',
      role: record.role,
    };
  }
}
