const MAX_LENGTH = 500;
const DELETE = 127;
const SPACE = 32;

/** Line breaks and the like, which could split a header. */
function hasControlCharacter(text: string): boolean {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);

    if (code < SPACE || code === DELETE) {
      return true;
    }
  }

  return false;
}

/**
 * A page in the dashboard to go to after signing in or switching organisation. Anything that
 * could leave the site, or carry a header, is refused, so a crafted link can't send anyone away.
 */
export function safeReturnPath(path: string | undefined): string | null {
  if (
    !path ||
    path.length > MAX_LENGTH ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    hasControlCharacter(path)
  ) {
    return null;
  }

  return path;
}

/**
 * A dashboard link for an email about one organisation. Someone on two teams lands in the right
 * one, because the switch page makes it active first. Doc 14, decision 284.
 */
export function switchLink(dashboardUrl: string, organizationId: string, path: string): string {
  const query = new URLSearchParams({ org: organizationId, to: path });

  return `${dashboardUrl}/switch?${query.toString()}`;
}
