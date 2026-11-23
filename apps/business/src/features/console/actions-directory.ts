import { reasonRule, type ActionCopy } from './action-copy';

/** Organisations, their fee overrides, and people's accounts (decision 1031). */
export const DIRECTORY_ACTIONS = {
  orgSuspend: {
    label: 'Suspend',
    title: (name) => `Suspend ${name}?`,
    body: 'Its event pages and sales stop straight away. The team can still sign in, read, refund buyers and scan at the door. They see your reason.',
    confirm: 'Suspend',
    done: (name) => `${name} is suspended`,
    isDestructive: true,
    reason: {
      label: 'Why',
      hint: 'Such as “Chargebacks above 3% while we check their ID”. The organiser sees this.',
      rule: reasonRule,
    },
  },
  orgReinstate: {
    label: 'Reinstate',
    title: (name) => `Reinstate ${name}?`,
    body: 'It can sell again, and its team can make changes. Its events go back on their pages.',
    confirm: 'Reinstate',
    done: (name) => `${name} is reinstated`,
    isDestructive: false,
  },
  feeOverrideEnd: {
    label: 'End now',
    title: (subject) => `End ${subject}?`,
    body: 'New checkouts pay Mela’s usual fee from now on. Orders already paid keep theirs.',
    confirm: 'End it',
    done: () => 'Fee override ended',
    isDestructive: true,
    reason: { label: 'Why', rule: reasonRule },
  },
  userSignOut: {
    label: 'Sign out everywhere',
    title: (name) => `Sign ${name} out everywhere?`,
    body: 'Every browser and the door app sign out now. They can sign in again straight away.',
    confirm: 'Sign out everywhere',
    done: (name) => `${name} is signed out everywhere`,
    isDestructive: true,
  },
  userDisable: {
    label: 'Disable account',
    title: (name) => `Disable ${name}?`,
    body: 'They’re signed out everywhere, and can’t sign in again until an admin enables the account. Their organisations carry on.',
    confirm: 'Disable account',
    done: (name) => `${name} is disabled`,
    isDestructive: true,
    reason: { label: 'Why', rule: reasonRule },
  },
  userRole: {
    label: 'Change Mela access',
    title: (name) => `Change ${name}’s Mela access?`,
    body: 'Logged with your reason. The console opens for them once their account has two-step verification.',
    confirm: 'Change access',
    done: (name) => `${name}’s Mela access changed`,
    isDestructive: false,
    reason: { label: 'Why', rule: reasonRule },
  },
  userEnable: {
    label: 'Enable account',
    title: (name) => `Enable ${name}?`,
    body: 'They can sign in again.',
    confirm: 'Enable account',
    done: (name) => `${name} is enabled`,
    isDestructive: false,
  },
  userResetTwoStep: {
    label: 'Reset two-step',
    title: (name) => `Reset two-step verification for ${name}?`,
    body: 'Only once you’ve checked it’s really them. Their authenticator and backup codes stop working, they’re signed out, and they’re emailed that two-step is off.',
    confirm: 'Reset two-step',
    done: (name) => `Two-step verification is off for ${name}`,
    isDestructive: true,
    reason: {
      label: 'How did you check who they are?',
      hint: 'Such as “Video call, matched photo ID to the account owner”.',
      rule: reasonRule,
    },
  },
} as const satisfies Record<
  | 'orgSuspend'
  | 'orgReinstate'
  | 'feeOverrideEnd'
  | 'userSignOut'
  | 'userDisable'
  | 'userRole'
  | 'userEnable'
  | 'userResetTwoStep',
  ActionCopy
>;
