import type { OccasionPermission, OccasionRole } from '@mela/contracts';

/** A member as access is decided from it: who they are, and what the host let them do. */
export type OccasionMemberAccess = {
  id: string;
  /** The mobile the member is keyed by, which the caller proved. */
  phone: string;
  role: OccasionRole;
  name: string;
  permissions: readonly OccasionPermission[];
};

/**
 * Who a caller's proved mobiles are on a function, read afresh on every request from the live
 * member rows (decisions 922 and 923), so a removed co-host is out on the next request: the host,
 * if one of them is, else a co-host. A port `occasions` provides, since core reads no module's
 * tables itself.
 */
export abstract class OccasionMemberLookup {
  abstract liveMember(
    occasionId: string,
    phones: readonly string[],
  ): Promise<OccasionMemberAccess | null>;
}
