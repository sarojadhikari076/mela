import { Global, Injectable, Module } from '@nestjs/common';
import type { AuditAction } from '@ticketpulse/contracts';
import { ClsService } from 'nestjs-cls';

const ACTOR = 'auditActor';

export type AuditActor = { id: string; name: string; email: string; ip: string | null };

/** For scheduled work, which nobody is doing at that moment. Scheduling it has its own entry. */
export const SYSTEM_ACTOR: AuditActor = {
  id: '00000000-0000-0000-0000-000000000000',
  name: 'TicketPulse',
  email: 'Automatic',
  ip: null,
};

export type AuditRecord = {
  organizationId: string;
  action: AuditAction;
  targetId: string;
  targetLabel: string;
  before?: Record<string, string>;
  after?: Record<string, string>;
};

export type ExportKind = 'orders' | 'attendees' | 'guests' | 'sales';

/** The row as it reaches the database: what happened, plus who did it and from where. */
type AuditCreateArgs = {
  data: AuditRecord & {
    actorId: string;
    actorName: string;
    actorEmail: string;
    ip: string | null;
  };
};

/** Met by Prisma's own transaction client and by the tenant client's. */
type AuditTransaction = {
  auditLog: {
    create: (args: AuditCreateArgs) => PromiseLike<unknown>;
  };
};

type RecordExportArgs = {
  organizationId: string;
  kind: ExportKind;
  /** The event's id, or the organisation's for a download across every event. */
  scopeId: string;
  scopeLabel: string;
  rows: number;
};

/**
 * Takes the caller's transaction, so an action and its entry succeed or fail together. A sensitive
 * action can't happen unrecorded, and the log can't claim something that didn't happen.
 */
@Injectable()
export class AuditLog {
  constructor(private readonly cls: ClsService) {}

  /** Set by the policy guard once it knows who's calling. */
  enter(actor: AuditActor): void {
    this.cls.set(ACTOR, actor);
  }

  /** Who's acting now, for a record that outlives them. */
  get actorName(): string {
    return this.cls.get<AuditActor | undefined>(ACTOR)?.name ?? SYSTEM_ACTOR.name;
  }

  /** Who's acting now, or nobody outside a request. The platform log records them in full. */
  get actor(): AuditActor | null {
    return this.cls.get<AuditActor | undefined>(ACTOR) ?? null;
  }

  /**
   * A download changes nothing, so it has no transaction of its own. Doc 09: every export of
   * personal data is recorded, with what it held and how many rows, never the rows themselves.
   */
  async recordExport(
    database: AuditTransaction,
    { organizationId, kind, scopeId, scopeLabel, rows }: RecordExportArgs,
  ): Promise<void> {
    await this.record(database, {
      organizationId,
      action: 'DATA_EXPORTED',
      targetId: scopeId,
      targetLabel: scopeLabel,
      after: { export: kind, rows: String(rows) },
    });
  }

  async record(transaction: AuditTransaction, record: AuditRecord): Promise<void> {
    const actor = this.cls.get<AuditActor | undefined>(ACTOR);

    if (!actor) {
      throw new Error('No actor in context. Is this route missing a policy?');
    }

    await transaction.auditLog.create({
      data: {
        ...record,
        actorId: actor.id,
        actorName: actor.name,
        actorEmail: actor.email,
        ip: actor.ip,
      },
    });
  }
}

@Global()
@Module({ providers: [AuditLog], exports: [AuditLog] })
export class AuditLogModule {}
