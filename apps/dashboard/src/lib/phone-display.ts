/** "+977 98…4567": enough of a number for its owner to know whose it is, and no more. */
export const shortPhone = (phone: string) =>
  `${phone.slice(0, 4)} ${phone.slice(4, 6)}…${phone.slice(-4)}`;
