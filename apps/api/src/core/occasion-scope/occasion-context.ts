import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import type { FamilyCaller } from '../family-proof/family-callers.js';

import type { OccasionMemberAccess } from './occasion-members.js';

const MOBILES = 'occasion.mobiles';
const ACCOUNT = 'occasion.account';
const OCCASION_ID = 'occasion.id';
const MEMBER = 'occasion.member';

function required<Value>(value: Value | undefined): Value {
  if (value === undefined) {
    throw new Error('No function in context. Is this route missing @RequireOccasion()?');
  }

  return value;
}

/**
 * The family's side of a request (ADR 0013): the mobiles the caller proved, by a family's code or
 * an account's (ADR 0014), and, on a function's own routes, which function and who the caller is
 * on it. Set by `OccasionGuard` once it has checked.
 */
@Injectable()
export class OccasionContext {
  constructor(private readonly cls: ClsService) {}

  enterCaller({ mobiles, accountId }: FamilyCaller): void {
    this.cls.set(
      MOBILES,
      mobiles.map(({ phone }) => phone),
    );
    this.cls.set(ACCOUNT, accountId);
  }

  /** The caller's account, or null for a family proof (decision 1126). Throws without a caller. */
  get accountId(): string | null {
    return required(this.cls.get<string | null | undefined>(ACCOUNT));
  }

  enter(occasionId: string, member: OccasionMemberAccess): void {
    this.cls.set(OCCASION_ID, occasionId);
    this.cls.set(MEMBER, member);
  }

  /**
   * A function with nobody on it in context (decision 1120): what a household's own link, the
   * worker making a function's passes follow it, and a venue counting its booking's guests reach.
   * The caller has decided the function is theirs to reach; `member` still throws.
   */
  enterFunction(occasionId: string): void {
    this.cls.set(OCCASION_ID, occasionId);
  }

  /** Every mobile the caller proved, none for an account with none. Throws without a caller. */
  get phones(): readonly string[] {
    return required(this.cls.get<readonly string[] | undefined>(MOBILES));
  }

  /**
   * The mobile the caller acts as: on a function, the one it is a member by; else the first it
   * proved, which an account's sign-in mobile is. Throws for a caller with no mobile.
   */
  get phone(): string {
    const member = this.cls.get<OccasionMemberAccess | undefined>(MEMBER);

    return member?.phone ?? required(this.phones[0]);
  }

  /** Throws rather than returning nothing, so a query can never run without a function. */
  get occasionId(): string {
    return required(this.cls.get<string | undefined>(OCCASION_ID));
  }

  get member(): OccasionMemberAccess {
    return required(this.cls.get<OccasionMemberAccess | undefined>(MEMBER));
  }
}
