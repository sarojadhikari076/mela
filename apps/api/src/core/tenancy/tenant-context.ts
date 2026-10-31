import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

const ORGANIZATION_ID = 'organizationId';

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
}
