import type { TextInputProps } from 'react-native';

/** What each kind of field tells the keyboard and the phone's password manager. */
export const KINDS = {
  // No autocorrect or spelling check: an address or a code is never a word to put right.
  email: {
    autoCapitalize: 'none',
    autoComplete: 'email',
    autoCorrect: false,
    spellCheck: false,
    keyboardType: 'email-address',
    textContentType: 'username',
  },
  password: {
    autoComplete: 'current-password',
    secureTextEntry: true,
    textContentType: 'password',
  },
  newPassword: {
    autoComplete: 'new-password',
    secureTextEntry: true,
    textContentType: 'newPassword',
  },
  code: {
    autoCapitalize: 'none',
    autoComplete: 'one-time-code',
    autoCorrect: false,
    spellCheck: false,
    textContentType: 'oneTimeCode',
  },
  // Someone else's address, such as a buyer's at the box office: not the account's own.
  theirEmail: {
    autoCapitalize: 'none',
    autoComplete: 'off',
    autoCorrect: false,
    spellCheck: false,
    keyboardType: 'email-address',
    textContentType: 'none',
  },
  // The person's own name, which the phone fills in from their card.
  name: { autoCapitalize: 'words', autoComplete: 'name', textContentType: 'name' },
  // A buyer's own first and last name at checkout, each filled from their card (decision 1039).
  givenName: { autoCapitalize: 'words', autoComplete: 'name-given', textContentType: 'givenName' },
  surname: { autoCapitalize: 'words', autoComplete: 'name-family', textContentType: 'familyName' },
  // Their own address for an invoice, filled from their card a line at a time.
  street: {
    autoCapitalize: 'words',
    autoComplete: 'street-address',
    textContentType: 'streetAddressLine1',
  },
  street2: { autoCapitalize: 'words', autoComplete: 'off', textContentType: 'streetAddressLine2' },
  town: { autoCapitalize: 'words', autoComplete: 'off', textContentType: 'addressCity' },
  postcode: {
    autoCapitalize: 'characters',
    autoComplete: 'postal-code',
    autoCorrect: false,
    textContentType: 'postalCode',
  },
  // An organisation's name, which the phone may know from the person's own card.
  organisation: { autoCapitalize: 'words', autoComplete: 'organization', autoCorrect: false },
  // What a venue calls a hall, a package or a dish: as written, nothing for the phone to fill in.
  itemName: { autoCapitalize: 'sentences', autoComplete: 'off' },
  // Someone else's name and number, taken down from a call: nothing for the phone to fill in.
  familyName: { autoCapitalize: 'words', autoComplete: 'off', autoCorrect: false },
  phone: { autoComplete: 'off', keyboardType: 'phone-pad', textContentType: 'none' },
  // A count already there is selected as the field opens, so typing replaces it.
  count: { autoComplete: 'off', keyboardType: 'number-pad', selectTextOnFocus: true },
  amount: { autoComplete: 'off', keyboardType: 'decimal-pad' },
  share: { autoComplete: 'off', keyboardType: 'decimal-pad' },
  // A wallet's transaction id or a bill number: letters and digits as written, never corrected.
  reference: {
    autoCapitalize: 'characters',
    autoComplete: 'off',
    autoCorrect: false,
    spellCheck: false,
  },
  // A page's address: lower case, never corrected, on the keyboard with a full stop and a slash.
  address: {
    autoCapitalize: 'none',
    autoComplete: 'off',
    autoCorrect: false,
    keyboardType: 'url',
    spellCheck: false,
  },
  // A web address, such as a family's livestream: typed as it is, with the keyboard's ".com".
  url: {
    autoCapitalize: 'none',
    autoComplete: 'url',
    autoCorrect: false,
    keyboardType: 'url',
    textContentType: 'URL',
  },
  note: { autoCapitalize: 'sentences', multiline: true, numberOfLines: 3 },
  // A paragraph, such as an organisation's About or a venue's terms: tall enough to read back.
  paragraph: {
    autoCapitalize: 'sentences',
    multiline: true,
    style: { minHeight: 112, paddingTop: 12 },
    textAlignVertical: 'top',
  },
} satisfies Record<string, TextInputProps>;

/** What the keyboard's Return key does, as a form asks of a field. */
export type ReturnKey = { next: () => void } | { send: () => void } | undefined;

/**
 * What the keyboard's Return key does: moves on, keeping the keyboard up between the two fields,
 * or sends the form; with neither, it only puts the keyboard away.
 */
export function returnProps(onReturn: ReturnKey) {
  if (onReturn === undefined) {
    return { submitBehavior: 'blurAndSubmit' } as const;
  }

  return 'next' in onReturn
    ? ({ onSubmitEditing: onReturn.next, returnKeyType: 'next', submitBehavior: 'submit' } as const)
    : ({
        onSubmitEditing: onReturn.send,
        returnKeyType: 'go',
        submitBehavior: 'blurAndSubmit',
      } as const);
}
