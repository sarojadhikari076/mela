/**
 * A household's invitation to a family's function, emailed when no Mela account has its mobile or
 * address (ADR 0015), in English, the source. The function and the day and place; never the
 * family's guests, numbers or money.
 */
export const invitationsEn = {
  functionInvite: {
    subject: '{function}: you’re invited',
    subjectUntitled: 'You’re invited',
    preview:
      'Open your invitation to see the day and the place, and say how many of you are coming.',
    eyebrow: 'Invitation',
    heading: 'You’re invited',
    body: '{household}, open your invitation to see the day and the place, and to say how many of you are coming.',
    day: 'Day',
    place: 'Place',
    notDecided: 'Still to be decided',
    ward: '{place}, ward {ward, number}',
    action: 'Open your invitation',
    app: 'Get <link>the Mela app</link> to keep every invitation in one place, answer in a tap and show your pass at the gate.',
    footer:
      '{function} added your address to their guest list on Mela. If you don’t know them, you can ignore this.',
    footerUntitled:
      'A family added your address to their guest list on Mela. If you don’t know them, you can ignore this.',
  },
};
