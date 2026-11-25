import { FAMILY_TOKEN_HEADER, isUuid, occasionCan, type OccasionAbility } from '@mela/contracts';
import {
  applyDecorators,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiHeader } from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';

import { POLICY_KEY, type Policy } from '../authorization/policy.js';
import { FamilyProofs } from '../family-proof/family-proofs.js';

import { OccasionContext } from './occasion-context.js';
import { OccasionNotAllowedError, OccasionNotFoundError } from './occasion-errors.js';
import { OccasionMemberLookup } from './occasion-members.js';

type FamilyRequest = {
  headers: Record<string, string | string[] | undefined>;
  params: { occasionId?: string };
};

/**
 * Who may call a family's routes (ADR 0013, decision 1105). Every call starts from the browser's
 * or the phone's proof of a number, sent in a header so no URL or log holds it; a route about a
 * function then reads, afresh, who that number is on it. A function the number doesn't reach is
 * the same 404 as one that doesn't exist, and a co-host asking for what the host didn't give them
 * is refused. Never a Better Auth session: families have no accounts to need.
 */
@Injectable()
class OccasionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly proofs: FamilyProofs,
    private readonly members: OccasionMemberLookup,
    private readonly context: OccasionContext,
  ) {}

  async canActivate(execution: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<Policy | undefined>(POLICY_KEY, [
      execution.getHandler(),
      execution.getClass(),
    ]);

    if (policy?.kind !== 'family') {
      throw new ForbiddenException();
    }

    const request = execution.switchToHttp().getRequest<FamilyRequest>();
    const token = request.headers[FAMILY_TOKEN_HEADER];
    const { phone } = this.proofs.read(typeof token === 'string' ? token : undefined);

    this.context.enterProof(phone);

    if (policy.ability === null) {
      return true;
    }

    const { occasionId } = request.params;
    const member =
      occasionId !== undefined && isUuid(occasionId)
        ? await this.members.liveMember(occasionId, phone)
        : null;

    if (!occasionId || !member) {
      throw new OccasionNotFoundError();
    }

    if (!occasionCan(member, policy.ability)) {
      throw new OccasionNotAllowedError();
    }

    this.context.enter(occasionId, member);

    return true;
  }
}

function familyPolicy(ability: OccasionAbility | null) {
  return applyDecorators(
    AllowAnonymous(),
    SetMetadata(POLICY_KEY, { kind: 'family', ability } satisfies Policy),
    UseGuards(OccasionGuard),
    ApiHeader({ name: FAMILY_TOKEN_HEADER, required: true }),
  );
}

/** Only a member of the route's `:occasionId` holding `ability` may call it. */
export const RequireOccasion = (ability: OccasionAbility) => familyPolicy(ability);

/** Anyone who proved a number, for a route about no function yet: listing or starting one. */
export const RequireFamilyProof = () => familyPolicy(null);
