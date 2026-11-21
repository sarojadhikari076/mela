import { assetLinksResponse } from '../../../lib/server/app-links';

/** Android reads it to verify that the dashboard's links may open Mela Business. */
export function GET(): Response {
  return assetLinksResponse();
}
