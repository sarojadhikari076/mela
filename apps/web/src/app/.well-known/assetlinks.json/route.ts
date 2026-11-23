import { assetLinksResponse } from '../../../lib/server/app-links';

/** Android reads it to verify that the storefront's links may open Mela. */
export function GET(): Response {
  return assetLinksResponse();
}
