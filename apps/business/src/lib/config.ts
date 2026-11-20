/**
 * The API, called directly at its own host (decision 975). A development build points it at the
 * machine running `pnpm dev` through `EXPO_PUBLIC_API_URL` in `apps/business/.env`.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.melatickets.com';
