import {
  canManageMember,
  ORGANIZATION_ROLES,
  type InvitationView,
  type Member,
  type OrganizationRole,
} from '@mela/contracts';
import { formatDayMonthIn } from '@mela/i18n';
import { FormGroup } from '@mela/native/ui/form-group';
import { IconTile } from '@mela/native/ui/icon-tile';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListCard, ListRow } from '@mela/native/ui/row';
import type { RowMenu, RowSwipes } from '@mela/native/ui/row-actions';
import { Section } from '@mela/native/ui/section';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { HeaderActions } from '../../shared/header-actions';
import type { ListTotal } from '../../shared/paging';
import type { RowActionSet } from '../../shared/row-action-set';
import { SelectField } from '../../shared/select-field';

export type TeamScreenProps = {
  /** The person looking, whose role decides whom they may manage and what they may hand out. */
  actorRole: OrganizationRole;
  actorUserId: string;
  timeZone: string;
  search: string;
  onSearch: (search: string) => void;
  role: OrganizationRole | null;
  onRole: (role: OrganizationRole | null) => void;
  /** Undefined until the API has answered. */
  members: Member[] | undefined;
  invitations: readonly InvitationView[] | undefined;
  failed: boolean;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onInvite: () => void;
  /** Opens what can be done to them: change their role, or remove them. */
  onMember: (member: Member) => void;
  /** Opens what can be done to it: send it again, or withdraw it. */
  onInvitation: (invitation: InvitationView) => void;
  /** The first page of members, which says how many there are in all. */
  total?: ListTotal;
  /** What a long press and a swipe offer on a member or an invitation (decision 1082). */
  memberActions?: (member: Member) => RowActionSet;
  invitationActions?: (invitation: InvitationView) => RowActionSet;
};

/** An action set as a row's long-press menu and its swipes from the end, which nothing leads. */
function useRowActions(title: string, set: RowActionSet | undefined) {
  const cancel = useTranslations('team');
  const menu: RowMenu | undefined = set && {
    title,
    cancel: cancel('keep'),
    actions: set.menu,
  };
  const swipes: RowSwipes | undefined = set && { trailing: set.swipes };

  return { menu, swipes };
}

const EVERYONE = 'ALL';

type InvitationLineProps = {
  actions?: RowActionSet;
  invitation: InvitationView;
  timeZone: string;
  onOpen: (invitation: InvitationView) => void;
};

/** One invitation: who it went to, as what and from whom, and when it lapses, or that it has. */
function InvitationLine({ actions, invitation, timeZone, onOpen }: InvitationLineProps) {
  const { menu, swipes } = useRowActions(invitation.email, actions);
  const t = useTranslations('team.pending');
  const roles = useTranslations('roles');
  const language = useLocale();
  const isExpired = invitation.state === 'EXPIRED';
  const role = roles(invitation.role);

  return (
    <ListRow
      accessibilityLabel={t('actions', { email: invitation.email })}
      leading={<IconTile name="mail" tone={isExpired ? 'warning' : 'neutral'} />}
      menu={menu}
      onPress={() => {
        onOpen(invitation);
      }}
      pressOpens="menu"
      subtitle={
        isExpired
          ? `${t('expired')} · ${t('invitedBy', { role, name: invitation.invitedBy })}`
          : t('invitedByExpires', {
              role,
              name: invitation.invitedBy,
              date: formatDayMonthIn(invitation.expiresAt, { timeZone, language }),
            })
      }
      subtitleTone={isExpired ? 'warning' : 'muted'}
      swipes={swipes}
      title={invitation.email}
    />
  );
}

type MemberLineProps = {
  actions?: RowActionSet;
  member: Member;
  isYou: boolean;
  canManage: boolean;
  onOpen: (member: Member) => void;
};

/** One member: their initials, name, role and address; one this person may manage opens a menu. */
function MemberLine({ actions, member, isYou, canManage, onOpen }: MemberLineProps) {
  const { menu, swipes } = useRowActions(member.name, canManage ? actions : undefined);
  const t = useTranslations('team.members');
  const words = useTranslations('teamApp');
  const roles = useTranslations('roles');

  return (
    <ListRow
      accessibilityLabel={canManage ? t('actionsFor', { name: member.name }) : undefined}
      leading={<InitialsAvatar name={member.name} size="sm" />}
      menu={menu}
      onPress={
        canManage
          ? () => {
              onOpen(member);
            }
          : undefined
      }
      pressOpens="menu"
      subtitle={`${roles(member.role)} · ${member.email}`}
      swipes={swipes}
      title={isYou ? words('you', { name: member.name }) : member.name}
    />
  );
}

/**
 * Settings › Team (decision 1018), the dashboard's on a phone: invitations still open first, each
 * sent again or withdrawn; then everyone on the team, found by name or email and narrowed by role,
 * a page at a time, the role a menu row rather than a row of pills (decision 1080). Whom someone may manage is the API's own rule (`canManageMember`): an owner
 * every role but another owner, an admin everyone below them, and nobody themselves.
 */
export function TeamScreen(props: TeamScreenProps) {
  const t = useTranslations('team');
  const words = useTranslations('teamApp');
  const roles = useTranslations('roles');
  const invitations = props.invitations ?? [];
  const isFiltered = props.search !== '' || props.role !== null;

  return (
    <>
      {/* Inviting is the page's one job, a symbol in its bar (decision 1080). */}
      <HeaderActions
        primary={{ label: t('invite.button'), icon: 'addPerson', onPress: props.onInvite }}
      />
      <PagedList
        emptyIcon="team"
        failed={props.failed}
        hasLeading
        hasMore={props.hasMore}
        isRefreshing={props.isRefreshing}
        keyOf={({ id }) => id}
        onMore={props.onMore}
        onRefresh={props.onRefresh}
        onRetry={props.onRetry}
        render={(member) => (
          <MemberLine
            actions={props.memberActions?.(member)}
            canManage={
              member.userId !== props.actorUserId && canManageMember(props.actorRole, member.role)
            }
            isYou={member.userId === props.actorUserId}
            member={member}
            onOpen={props.onMember}
          />
        )}
        rows={props.members}
        summary={props.total === undefined ? undefined : t('count', { count: props.total.total })}
        top={
          <View className="gap-5">
            {invitations.length > 0 && (
              <Section title={t('pending.heading')}>
                <ListCard inset="leading">
                  {invitations.map((invitation) => (
                    <InvitationLine
                      actions={props.invitationActions?.(invitation)}
                      invitation={invitation}
                      key={invitation.id}
                      onOpen={props.onInvitation}
                      timeZone={props.timeZone}
                    />
                  ))}
                </ListCard>
              </Section>
            )}
            <Section title={t('members.label')}>
              <ListSearch label={t('search')} onChange={props.onSearch} value={props.search} />
              <FormGroup>
                <SelectField
                  label={t('filterLabel')}
                  onChange={(value) => {
                    props.onRole(value === EVERYONE ? null : (value as OrganizationRole));
                  }}
                  options={[
                    { value: EVERYONE, label: t('allRoles') },
                    ...ORGANIZATION_ROLES.map((value) => ({ value, label: roles(value) })),
                  ]}
                  value={props.role ?? EVERYONE}
                />
              </FormGroup>
            </Section>
          </View>
        }
        words={{
          emptyTitle: isFiltered ? t('members.emptyTitle') : words('emptyTitle'),
          emptyHint: isFiltered ? t('members.emptyHint') : words('emptyHint'),
          failed: words('failed'),
          retry: words('retry'),
        }}
      />
    </>
  );
}
