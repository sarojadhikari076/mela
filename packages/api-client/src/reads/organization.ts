import { required, signedIn, unlessForbidden, type ApiClient } from '../client.js';
import {
  organizationsControllerProfile,
  attentionControllerList,
  auditControllerList,
  invitationsControllerList,
  issuesControllerCounts,
  issuesControllerList,
  meControllerMe,
  organizationsControllerMembers,
  organizationsControllerVatSettings,
  organizationPlanControllerDescribe,
  announcementsControllerList,
  readinessControllerGet,
  stripeControllerCurrent,
} from '../generated/sdk.gen.js';
import type {
  OrganizationProfileDtoOutput,
  AttentionListDtoOutput,
  AuditControllerListData,
  AuditListDtoOutput,
  CurrentUserDtoOutput,
  InvitationListDtoOutput,
  IssueCountsDtoOutput,
  IssueListDtoOutput,
  IssuesControllerListData,
  MemberListDtoOutput,
  OrganizationPlanDtoOutput,
  OrganizationReadinessDtoOutput,
  AnnouncementListDtoOutput,
  OrganizationsControllerMembersData,
  PayoutAccountDtoOutput,
  VatSettingsDtoOutput,
} from '../generated/types.gen.js';

/**
 * Returns null when there is no valid session. Any other failure throws, so an outage
 * shows an error instead of sending a signed-in organiser back to the sign-in page.
 */
export async function getCurrentUser(
  client: ApiClient,
  cookie: string,
): Promise<CurrentUserDtoOutput | null> {
  const reply = await meControllerMe(signedIn(client, cookie));

  return reply.response?.status === 401 ? null : required('the current user', reply);
}

export async function listIssues(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: IssuesControllerListData['query'],
): Promise<IssueListDtoOutput | null> {
  return unlessForbidden(
    'reports',
    await issuesControllerList({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

/** For the sidebar and the bell. Null for a role that doesn't work reports. */
export async function getIssueCounts(
  client: ApiClient,
  cookie: string,
  orgId: string,
  eventId?: string,
): Promise<IssueCountsDtoOutput | null> {
  return unlessForbidden(
    'reports',
    await issuesControllerCounts({
      ...signedIn(client, cookie),
      path: { orgId },
      query: eventId ? { eventId } : {},
    }),
  );
}

export async function listAuditLog(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: AuditControllerListData['query'],
): Promise<AuditListDtoOutput | null> {
  return unlessForbidden(
    'the audit log',
    await auditControllerList({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

export async function getPayoutAccount(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<PayoutAccountDtoOutput | null> {
  return unlessForbidden(
    'payouts',
    await stripeControllerCurrent({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

/** The public profile at /o/<slug> (decision 527). */
export async function getOrganizationProfile(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<OrganizationProfileDtoOutput | null> {
  return unlessForbidden(
    'the public profile',
    await organizationsControllerProfile({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

export async function getVatSettings(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<VatSettingsDtoOutput | null> {
  return unlessForbidden(
    'VAT settings',
    await organizationsControllerVatSettings({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

/** An organisation's terms with Mela: its trust level and the fee it pays in each currency. */
export async function getOrganizationPlan(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<OrganizationPlanDtoOutput> {
  return required(
    'the organisation’s plan',
    await organizationPlanControllerDescribe({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

/** Mela's notices showing to this organisation that this person hasn't put away (decision 500). */
export async function listAnnouncements(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<AnnouncementListDtoOutput> {
  return required(
    'notices',
    await announcementsControllerList({ ...signedIn(client, cookie), path: { orgId } }),
  );
}

export async function listInvitations(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<InvitationListDtoOutput['items'] | null> {
  const reply = await invitationsControllerList({ ...signedIn(client, cookie), path: { orgId } });

  return unlessForbidden('invitations', reply)?.items ?? null;
}

export async function listMembers(
  client: ApiClient,
  cookie: string,
  orgId: string,
  query: OrganizationsControllerMembersData['query'],
): Promise<MemberListDtoOutput | null> {
  return unlessForbidden(
    'members',
    await organizationsControllerMembers({ ...signedIn(client, cookie), path: { orgId }, query }),
  );
}

/** The bell: alerts, and the reports waiting for a role that works them. */
export async function listAttention(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<AttentionListDtoOutput> {
  const reply = await attentionControllerList({ ...signedIn(client, cookie), path: { orgId } });

  return required('alerts', reply);
}

/** How far the organisation is from a first sale or booking, for whoever is signed in (765). */
export async function getOrganizationReadiness(
  client: ApiClient,
  cookie: string,
  orgId: string,
): Promise<OrganizationReadinessDtoOutput> {
  return required(
    'the setup steps',
    await readinessControllerGet({ ...signedIn(client, cookie), path: { orgId } }),
  );
}
