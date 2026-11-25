import { FAMILY_TOKEN_HEADER } from '@mela/contracts';
import { createParamDecorator, Injectable, Optional, type ExecutionContext } from '@nestjs/common';

import { FamilyProofs } from './family-proofs.js';

/** A mobile a caller reaches functions through, and when it was proved: null when unknown. */
export type ProvedMobile = { phone: string; provedAt: Date | null };

/** The signed-in person, as Better Auth's session names them. */
export type SessionHolder = {
  id: string;
  email: string;
  emailVerified: boolean;
  phoneNumber?: string | null;
  phoneNumberVerified?: boolean | null;
};

/** What a family's route was called with: a family proof in its header, or an account's session. */
export type FamilyCredential = {
  token: string | undefined;
  account: { holder: SessionHolder; signedInAt: Date } | null;
};

/**
 * Who is calling: the mobiles they reach a family's functions through (ADR 0014), and their account,
 * or null for a family proof, which has none.
 */
export type FamilyCaller = { mobiles: readonly ProvedMobile[]; accountId: string | null };

/**
 * The mobiles an account reaches functions through, each with when it was proved (ADR 0014,
 * decision 1124). A port `buyers` provides, which keeps an account's proved contacts, since core
 * reads no module's tables itself.
 */
export abstract class AccountMobiles {
  abstract of(holder: SessionHolder, signedInAt: Date): Promise<ProvedMobile[]>;
}

type CredentialRequest = {
  headers: Record<string, string | string[] | undefined>;
  /** Set by Better Auth's guard on every route, an anonymous one too. */
  user?: SessionHolder | null;
  session?: { session?: { createdAt: Date | string } | null } | null;
};

/** Reads the family proof's header and the session Better Auth's guard attached. */
export function credentialOf(request: CredentialRequest): FamilyCredential {
  const header = request.headers[FAMILY_TOKEN_HEADER];
  const createdAt = request.session?.session?.createdAt;

  return {
    token: typeof header === 'string' ? header : undefined,
    account:
      request.user && createdAt !== undefined
        ? { holder: request.user, signedInAt: new Date(createdAt) }
        : null,
  };
}

/** A family route's credential, for the routes that read the caller in their service. */
export const FamilyCredentials = createParamDecorator((_: unknown, context: ExecutionContext) =>
  credentialOf(context.switchToHttp().getRequest<CredentialRequest>()),
);

/**
 * Who is calling a family's route (ADR 0014, decision 1124): the number a family proof was made
 * for, or the mobiles an account has proved. A proof wins when one is sent, as a Mela build in the
 * field sends it, so a bad proof is refused rather than passed over for the session. With neither,
 * the caller is told to prove a number.
 */
@Injectable()
export class FamilyCallers {
  constructor(
    private readonly proofs: FamilyProofs,
    // Provided by `buyers` in the API; the worker, which takes no family's calls, has none.
    @Optional() private readonly accounts?: AccountMobiles,
  ) {}

  async read({ token, account }: FamilyCredential): Promise<FamilyCaller> {
    if (token !== undefined || account === null) {
      const { phone, provedAt } = this.proofs.read(token);

      return { mobiles: [{ phone, provedAt }], accountId: null };
    }

    return {
      mobiles: (await this.accounts?.of(account.holder, account.signedInAt)) ?? [],
      accountId: account.holder.id,
    };
  }
}
