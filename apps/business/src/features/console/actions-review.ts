import { noteRule, reasonRule, type ActionCopy } from './action-copy';

/** Listings, organiser checks and complaints (decisions 1029, 1030). */
export const REVIEW_ACTIONS = {
  list: {
    label: 'List on Mela',
    title: (name) => `List ${name} on Mela?`,
    body: 'It appears in Mela’s own listings and search. Its own link works either way.',
    confirm: 'List on Mela',
    done: (name) => `${name} is listed`,
    isDestructive: false,
  },
  unlist: {
    label: 'Don’t list',
    title: (name) => `Don’t list ${name}?`,
    body: 'Its link keeps working and it stays on sale. It just won’t appear in Mela’s own listings.',
    confirm: 'Don’t list',
    done: (name) => `${name} won’t be listed`,
    isDestructive: false,
    reason: {
      label: 'Why',
      hint: 'For the log, such as “Duplicate of another listing”.',
      rule: reasonRule,
    },
  },
  takeDown: {
    label: 'Take down',
    title: (name) => `Take down ${name}?`,
    body: 'Its page goes, and nobody can buy. Tickets already sold still scan at the door. The organiser sees your reason.',
    confirm: 'Take down',
    done: (name) => `${name} is taken down`,
    isDestructive: true,
    reason: {
      label: 'Why',
      hint: 'Such as “Reported as a counterfeit listing”.',
      rule: reasonRule,
    },
  },
  restore: {
    label: 'Restore',
    title: (name) => `Restore ${name}?`,
    body: 'Its page comes back, and it goes on sale again if it’s still published.',
    confirm: 'Restore',
    done: (name) => `${name} is restored`,
    isDestructive: false,
  },
  checkApprove: {
    label: 'Approve',
    title: () => 'Approve this check?',
    body: 'Mela can then pay this organiser out to the account named here. The owner is emailed.',
    confirm: 'Approve',
    done: (name) => `${name}’s check is approved`,
    isDestructive: false,
  },
  checkChanges: {
    label: 'Ask for changes',
    title: () => 'Ask for changes?',
    body: 'The owner is emailed what you write, and can fix it and send the check again.',
    confirm: 'Ask for changes',
    done: () => 'Changes asked for',
    isDestructive: false,
    reason: { label: 'What they need to do', rule: noteRule },
  },
  checkReject: {
    label: 'Refuse',
    title: () => 'Refuse this check?',
    body: 'A refused check is final: the owner can no longer change it, and nothing is paid out. Use Ask for changes for anything they can fix.',
    confirm: 'Refuse',
    done: () => 'Refused',
    isDestructive: true,
    reason: { label: 'Why', rule: noteRule },
  },
  complaintResolve: {
    label: 'Resolve',
    title: (reference) => `Resolve ${reference}?`,
    body: 'It leaves the open queue. The buyer isn’t emailed, so reply first if they should hear from us.',
    confirm: 'Resolve',
    done: (reference) => `${reference} is resolved`,
    isDestructive: false,
    reason: { label: 'How it was resolved', hint: 'For the log.', rule: reasonRule },
  },
} as const satisfies Record<
  | 'list'
  | 'unlist'
  | 'takeDown'
  | 'restore'
  | 'checkApprove'
  | 'checkChanges'
  | 'checkReject'
  | 'complaintResolve',
  ActionCopy
>;
