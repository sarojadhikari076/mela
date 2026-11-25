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
import { credentialOf, FamilyCallers } from '../family-proof/family-callers.js';

import { OccasionContext } from './occasion-context.js';
import { OccasionNotAllowedError, OccasionNotFoundError } from './occasion-errors.js';
import { OccasionMemberLookup } from './occasion-members.js';

type FamilyRequest = Parameters<typeof credentialOf>[0] & { params: { occasionId?: string } };

/**
 * Who may call a family's routes (ADR 0013, decision 1105; ADR 0014, decision 1124). A call comes
 * with a family's proof of a number, sent in a header so no URL or log holds it, or with a Mela
 * account's session, which reaches functions through the mobiles the account proved. A route
 * about a function then reads, afresh, who those numbers are on it. A function none of them
 * reaches is the same 404 as one that doesn't exist, and a co-host asking for what the host didn't
 * give them is refused.
 */
@Injectable()
class OccasionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly callers: FamilyCallers,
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
    const caller = await this.callers.read(credentialOf(request));

    this.context.enterCaller(caller);

    if (policy.ability === null) {
      return true;
    }

    const { occasionId } = request.params;
    const member =
      occasionId !== undefined && isUuid(occasionId)
        ? await this.members.liveMember(occasionId, this.context.phones)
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
    // A Mela build in the field sends it; an account's session needs none (decision 1124).
    ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false }),
  );
}

/** Only a member of the route's `:occasionId` holding `ability` may call it. */
export const RequireOccasion = (ability: OccasionAbility) => familyPolicy(ability);

/** Anyone who proved a number, or is signed in, for a route about no function yet. */
export const RequireFamilyProof = () => familyPolicy(null);
