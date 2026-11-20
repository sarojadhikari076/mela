import type { OrganizationRole } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

const ORGANIZATION_ID = 'organizationId';
const MEMBER = 'member';
const EVENT_SCOPE = 'eventScope';

export type TenantMember = { userId: string; role: OrganizationRole };

/** The organization this request acts on, set by the authorization guard once it has checked. */
@Injectable()
export class TenantContext {
  constructor(private readonly cls: ClsService) {}

  enter(organizationId: string): void {
    this.cls.set(ORGANIZATION_ID, organizationId);
  }

  /** Throws rather than returning nothing, so a query can never run without a tenant. */
  get organizationId(): string {
    const organizationId = this.cls.get<string | undefined>(ORGANIZATION_ID);

    if (!organizationId) {
      throw new Error('No tenant in context. Is this route missing @RequireRole()?');
    }

    return organizationId;
  }

  enterMember(member: TenantMember): void {
    this.cls.set(MEMBER, member);
  }

  /** Throws outside a member's request, such as in a worker, where nobody is acting. */
  get member(): TenantMember {
    const member = this.cls.get<TenantMember | undefined>(MEMBER);

    if (!member) {
      throw new Error('No member in context. Is this route missing @RequireRole()?');
    }

    return member;
  }

  /**
   * The member acting, or null where nobody is: a family's page making the passes for their
   * function (P2c), whose event has no creator to assign.
   */
  get memberOrNull(): TenantMember | null {
    return this.cls.get<TenantMember | undefined>(MEMBER) ?? null;
  }

  /** Event managers and door staff only see the events they're assigned to. See doc 03. */
  enterEventScope(eventIds: readonly string[]): void {
    this.cls.set(EVENT_SCOPE, eventIds);
  }

  /** For an event this request is creating, which its creator manages from the start. */
  widenEventScope(eventId: string): void {
    const scope = this.eventScope;

    if (scope !== null) {
      this.cls.set(EVENT_SCOPE, [...scope, eventId]);
    }
  }

  /** Null means every event in the organization. */
  get eventScope(): readonly string[] | null {
    return this.cls.get<readonly string[] | undefined>(EVENT_SCOPE) ?? null;
  }
}
