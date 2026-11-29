import { z } from 'zod';

import type { AbilityAction, AbilitySubject } from './ability.js';
import { NAME_MAX_LENGTH, TWO_FACTOR_ROLES } from './auth.js';
import { LANGUAGES } from './languages.js';
import { membershipSchema, type Membership, type OrganizationRole } from './organization.js';
import { emailInput, singleLine } from './text.js';

export const currentUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  activeOrganizationId: z.uuid().nullable(),
  /**
   * Two-step with an authenticator app (ADR 0015). `enabled`: the account has it set up.
   * `passed`: this session needs no more, signed in by Google or Apple, or by a code and then the
   * app. `enforced` is off only on machines that set TWO_FACTOR_REQUIRED=off, such as local ones.
   */
  twoFactor: z.object({ enabled: z.boolean(), enforced: z.boolean(), passed: z.boolean() }),
  /** Mela staff, who can open the platform console. Null for everyone else. */
  platformRole: z.enum(['ADMIN', 'SUPPORT']).nullable(),
  /** The language they read the dashboard in, chosen in the account menu (decision 442). */
  language: z.enum(LANGUAGES),
  /**
   * Every organisation the person belongs to, with their role. Here rather than a second call,
   * because each dashboard page needs both (decision 286).
   */
  memberships: z.array(membershipSchema),
  /**
   * Mela staff looking at an organisation's dashboard, read only, until `expiresAt` (decision
   * 499). The membership is how the dashboard shows it: everything readable, nothing changeable.
   */
  viewing: z.object({ membership: membershipSchema, expiresAt: z.iso.datetime() }).nullable(),
});

export type CurrentUser = z.infer<typeof currentUserSchema>;

/**
 * The organisation someone is working in, which the dashboard and Mela Business both ask for. It
 * is the one Mela staff are viewing, else the session's choice. Failing both, it is the first they
 * belong to: a phone's first sign-in has no choice yet, and a choice can stop being valid.
 */
export function activeMembership({
  viewing,
  activeOrganizationId,
  memberships,
}: Pick<CurrentUser, 'viewing' | 'activeOrganizationId' | 'memberships'>): Membership | null {
  if (viewing) {
    return viewing.membership;
  }

  return memberships.find(({ id }) => id === activeOrganizationId) ?? memberships[0] ?? null;
}

/**
 * What someone may change about their own account from the dashboard: either or both. The one
 * way to change a name, so it is held to the rule sign-up holds it to.
 */
export const updateMeSchema = z
  .strictObject({
    name: singleLine(NAME_MAX_LENGTH).min(1, 'Enter your name').optional(),
    language: z.enum(LANGUAGES).optional(),
  })
  .refine(({ name, language }) => name !== undefined || language !== undefined, {
    message: 'Nothing to change',
  });

export type UpdateMe = z.infer<typeof updateMeSchema>;

/** Deleting your own account (decision 767): the address typed back, as the page asks. */
export const deleteMeSchema = z.strictObject({ confirmEmail: emailInput() });

/** The organisations that stop it, each one you alone own with something still to come. */
export const accountDeletionBlockersSchema = z.object({
  organizations: z.array(z.object({ id: z.uuid(), name: z.string() })),
});

export type DeleteMe = z.infer<typeof deleteMeSchema>;
export type AccountDeletionBlockers = z.infer<typeof accountDeletionBlockersSchema>;

/**
 * What a privileged role can't do on a code alone (decision 596): move money, say where it is
 * paid, or change who is on the team. Everything else, such as building a first event, waits for
 * nothing, so a new organiser reaches a draft before they are asked for an authenticator.
 */
export function actionNeedsTwoFactor(action: AbilityAction, subject: AbilitySubject): boolean {
  return (
    action === 'refund' ||
    (action === 'write' && (subject === 'PayoutAccount' || subject === 'Team'))
  );
}

/**
 * Whether this session must pass two-step before a protected action in an organisation where the
 * person holds `role` (ADR 0015). Google and Apple sign-ins aren't challenged, because the provider
 * checks who it is; a code from an inbox or a phone is, once, with the authenticator app, which is
 * set up first when the account has none. The API and the apps all ask this.
 */
export function needsTwoFactor(
  { twoFactor }: Pick<CurrentUser, 'twoFactor'>,
  role: OrganizationRole,
): boolean {
  return (
    twoFactor.enforced && !twoFactor.passed && TWO_FACTOR_ROLES.some((needed) => needed === role)
  );
}

/**
 * Whether Mela staff must pass two-step before the platform console answers them at all. They can
 * see every organisation, so they need it wherever an owner would, whatever their own roles
 * (decision 270). The API refuses every console request until then, and the console says why
 * instead of failing (decision 907).
 */
export function needsPlatformTwoFactor(user: Pick<CurrentUser, 'twoFactor'>): boolean {
  return needsTwoFactor(user, 'owner');
}
