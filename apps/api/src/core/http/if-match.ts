import { DomainError } from '../errors/domain-error.js';

export class VersionRequiredError extends DomainError {
  readonly code = 'VERSION_REQUIRED';
  readonly status = 428;
  readonly title = 'Send the version you are editing in If-Match';
}

/** Organiser edits send the version they started from, so they can't silently overwrite. */
export function parseVersion(ifMatch: string | undefined): number {
  const version = /^"?(\d+)"?$/.exec(ifMatch ?? '')?.[1];

  if (!version) {
    throw new VersionRequiredError();
  }

  return Number(version);
}
