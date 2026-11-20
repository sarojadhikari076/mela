/*
 * An invitation opened by its link, held while its person signs in or adds their account, so it
 * opens again once they're in (decision 994). In memory only and never kept: its token lets
 * someone onto a team. It goes when they join, or put it off.
 */
let held: string | null = null;

export function holdInvitation(token: string): void {
  held = token;
}

export function heldInvitation(): string | null {
  return held;
}

export function letInvitationGo(): void {
  held = null;
}
