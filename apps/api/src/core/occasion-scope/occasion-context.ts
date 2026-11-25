import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import type { OccasionMemberAccess } from './occasion-members.js';

const PHONE = 'occasion.phone';
const OCCASION_ID = 'occasion.id';
const MEMBER = 'occasion.member';

function required<Value>(value: Value | undefined): Value {
  if (value === undefined) {
    throw new Error('No function in context. Is this route missing @RequireOccasion()?');
  }

  return value;
}

/**
 * The family's side of a request (ADR 0013): the number it proved, and, on a function's own
 * routes, which function and who the number is on it. Set by `OccasionGuard` once it has checked.
 */
@Injectable()
export class OccasionContext {
  constructor(private readonly cls: ClsService) {}

  enterProof(phone: string): void {
    this.cls.set(PHONE, phone);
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

  /** The proved number. Throws on a route that didn't ask for a proof. */
  get phone(): string {
    return required(this.cls.get<string | undefined>(PHONE));
  }

  /** Throws rather than returning nothing, so a query can never run without a function. */
  get occasionId(): string {
    return required(this.cls.get<string | undefined>(OCCASION_ID));
  }

  get member(): OccasionMemberAccess {
    return required(this.cls.get<OccasionMemberAccess | undefined>(MEMBER));
  }
}
