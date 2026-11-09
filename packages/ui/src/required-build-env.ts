/**
 * Settings a Next app bakes in at **build time**, and refuses to build without.
 *
 * A value read at build time does not fail when it is missing — it ships. The app builds, deploys,
 * answers 200, and is quietly wrong: a rewrite that goes nowhere, an image host the Content
 * Security Policy will not allow, a link pointing at whatever the last build was told.
 *
 * That has happened twice here. The deployment ran for an afternoon with `DASHBOARD_URL` still
 * naming a `*.vercel.app` host, so "Start selling, free" sent organisers to the old dashboard; and
 * `/privacy` published a contact address on a domain somebody else owns. Both were correct in the
 * host's settings and absent from the build, which is the one state nothing reported. The
 * dashboard has its own version of this, where `STORAGE_PUBLIC_URL` missing from `img-src` leaves
 * every cover blocked while the storefront shows the same image perfectly.
 *
 * Same reasoning as doc 14, decision 386, where production refuses to boot on a reserved
 * `EMAIL_FROM` rather than failing later at Resend: when the failure cannot be seen from the thing
 * that failed, refuse at the point where it is still obvious.
 *
 * Each app owns its own list, because what is fatal differs: the door app needs only `API_URL`.
 */
export type BuildEnvSpec = Readonly<Record<string, string>>;

/** The names that are absent or blank. Whitespace counts as absent: a blank value is not a value. */
export function missingBuildEnv(
  spec: BuildEnvSpec,
  env: Readonly<Record<string, string | undefined>>,
): string[] {
  return Object.keys(spec).filter((name) => (env[name] ?? '').trim() === '');
}

/** What to print when a build is refused: each name, and what it would have broken. */
export function missingBuildEnvMessage(app: string, spec: BuildEnvSpec, missing: string[]): string {
  return [
    `${app} cannot be built without ${missing.length === 1 ? 'this setting' : 'these settings'}:`,
    ...missing.map((name) => `  ${name} — ${spec[name]}`),
    '',
    'They are read at build time, so an absent one ships a site that answers 200 and is wrong.',
    'Set them on the host and build again. Locally they come from .env at the repository root.',
  ].join('\n');
}
