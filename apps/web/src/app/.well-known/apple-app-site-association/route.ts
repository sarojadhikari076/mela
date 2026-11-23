import { appleAppSiteAssociationResponse } from '../../../lib/server/app-links';

/** Apple reads it, with no extension and no redirect, to let these links open Mela. */
export function GET(): Response {
  return appleAppSiteAssociationResponse();
}
