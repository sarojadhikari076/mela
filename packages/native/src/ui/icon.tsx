import { SymbolView, type SymbolViewProps, type SymbolWeight } from 'expo-symbols';
import { useThemeColor } from 'heroui-native';

type PlatformNames = Exclude<SymbolViewProps['name'], string>;
type SymbolPair = {
  ios: NonNullable<PlatformNames['ios']>;
  android: NonNullable<PlatformNames['android']>;
};

/**
 * Every icon the apps draw, named for what it means rather than how it looks, as SF Symbols on
 * iOS and Material Symbols on Android: the sets each platform's own tabs, menus and sheets use, so
 * an icon in a row matches the one in the tab bar (decision 1015). Both names are type-checked
 * against the symbols each platform ships.
 */
export const ICONS = {
  add: { ios: 'plus', android: 'add' },
  addPerson: { ios: 'person.badge.plus', android: 'person_add' },
  alert: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  appointment: { ios: 'calendar.badge.clock', android: 'event_upcoming' },
  // Back to the page before, as each platform's own bar draws it.
  back: { ios: 'chevron.left', android: 'arrow_back' },
  arrival: { ios: 'figure.walk.arrival', android: 'login' },
  bank: { ios: 'building.columns', android: 'account_balance' },
  bell: { ios: 'bell', android: 'notifications' },
  boxOffice: { ios: 'storefront', android: 'storefront' },
  // The organisations an account is on: teams stacked, apart from a venue's building.
  organisations: { ios: 'rectangle.stack.badge.person.crop', android: 'switch_account' },
  palette: { ios: 'paintpalette', android: 'palette' },
  // A public page about someone: a card with a person, apart from the language's globe.
  profileCard: { ios: 'person.text.rectangle', android: 'badge' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  call: { ios: 'phone.fill', android: 'call' },
  camera: { ios: 'camera', android: 'photo_camera' },
  card: { ios: 'creditcard', android: 'credit_card' },
  cash: { ios: 'banknote', android: 'payments' },
  chart: { ios: 'chart.bar', android: 'bar_chart' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  // A task still to do: an empty circle, as Reminders draws one.
  toDo: { ios: 'circle', android: 'radio_button_unchecked' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  // A menu opening by its field, as iOS marks a pop-up button.
  chevronUpDown: { ios: 'chevron.up.chevron.down', android: 'unfold_more' },
  clock: { ios: 'clock', android: 'schedule' },
  close: { ios: 'xmark', android: 'close' },
  // What a row is held by to move it, as iOS's reorder control is drawn.
  grip: { ios: 'line.3.horizontal', android: 'drag_handle' },
  copy: { ios: 'doc.on.doc', android: 'content_copy' },
  delete: { ios: 'trash', android: 'delete' },
  document: { ios: 'doc.text', android: 'description' },
  door: { ios: 'door.left.hand.open', android: 'door_open' },
  edit: { ios: 'pencil', android: 'edit' },
  enquiry: { ios: 'questionmark.bubble', android: 'contact_support' },
  event: { ios: 'ticket', android: 'confirmation_number' },
  // Out of the app, to the browser: a row's end for a link to the web (decision 1023).
  external: { ios: 'arrow.up.right', android: 'open_in_new' },
  faceId: { ios: 'faceid', android: 'fingerprint' },
  food: { ios: 'fork.knife', android: 'restaurant' },
  function: { ios: 'party.popper', android: 'celebration' },
  gate: { ios: 'arrow.right.to.line', android: 'input' },
  gift: { ios: 'gift', android: 'redeem' },
  guests: { ios: 'person.2', android: 'group' },
  hall: { ios: 'building.2', android: 'apartment' },
  hold: { ios: 'hourglass', android: 'hourglass_top' },
  // Where the app opens: the first tab, Home.
  home: { ios: 'house', android: 'home' },
  inbox: { ios: 'tray', android: 'inbox' },
  info: { ios: 'info.circle', android: 'info' },
  issue: { ios: 'exclamationmark.bubble', android: 'feedback' },
  language: { ios: 'globe', android: 'language' },
  link: { ios: 'link', android: 'link' },
  list: { ios: 'list.bullet', android: 'list' },
  live: { ios: 'dot.radiowaves.left.and.right', android: 'sensors' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on' },
  lock: { ios: 'lock', android: 'lock' },
  mail: { ios: 'envelope', android: 'mail' },
  message: { ios: 'message', android: 'sms' },
  money: { ios: 'banknote', android: 'payments' },
  moon: { ios: 'moon', android: 'dark_mode' },
  // A row moved one place in its list, from its menu (decision 1083).
  moveDown: { ios: 'arrow.down', android: 'arrow_downward' },
  moveUp: { ios: 'arrow.up', android: 'arrow_upward' },
  minus: { ios: 'minus', android: 'remove' },
  // Where an account is signed in, by what kind of device it is (decision 1017).
  devicePhone: { ios: 'iphone', android: 'smartphone' },
  deviceTablet: { ios: 'ipad', android: 'tablet' },
  deviceDesktop: { ios: 'laptopcomputer', android: 'computer' },
  key: { ios: 'key', android: 'key' },
  shield: { ios: 'lock.shield', android: 'shield_lock' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  offline: { ios: 'wifi.slash', android: 'wifi_off' },
  order: { ios: 'bag', android: 'shopping_bag' },
  orders: { ios: 'list.clipboard', android: 'receipt_long' },
  payout: { ios: 'arrow.up.forward.app', android: 'outbox' },
  percent: { ios: 'percent', android: 'percent' },
  person: { ios: 'person', android: 'person' },
  print: { ios: 'printer', android: 'print' },
  qr: { ios: 'qrcode', android: 'qr_code_2' },
  quote: { ios: 'doc.plaintext', android: 'request_quote' },
  // Mela's console (decision 1029): its notices, its log, the servers and what's featured.
  megaphone: { ios: 'megaphone', android: 'campaign' },
  history: { ios: 'clock.arrow.circlepath', android: 'history' },
  server: { ios: 'server.rack', android: 'dns' },
  star: { ios: 'star', android: 'star' },
  receipt: { ios: 'scroll', android: 'receipt' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  refund: { ios: 'arrow.uturn.backward', android: 'undo' },
  scan: { ios: 'qrcode.viewfinder', android: 'qr_code_scanner' },
  search: { ios: 'magnifyingglass', android: 'search' },
  send: { ios: 'paperplane', android: 'send' },
  settings: { ios: 'gearshape', android: 'settings' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  signOut: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  sun: { ios: 'sun.max', android: 'light_mode' },
  switch: { ios: 'arrow.left.arrow.right', android: 'swap_horiz' },
  // An event's setup (decision 1023): its tickets, its options, its shared capacity, its codes.
  ticket: { ios: 'ticket', android: 'confirmation_number' },
  options: { ios: 'list.bullet.rectangle', android: 'checklist' },
  capacity: { ios: 'gauge.with.dots.needle.33percent', android: 'speed' },
  promo: { ios: 'tag', android: 'sell' },
  photo: { ios: 'photo', android: 'image' },
  team: { ios: 'person.3', android: 'groups' },
  torch: { ios: 'flashlight.on.fill', android: 'flashlight_on' },
  trendDown: { ios: 'arrow.down.right', android: 'trending_down' },
  trendUp: { ios: 'arrow.up.right', android: 'trending_up' },
  undo: { ios: 'arrow.uturn.backward', android: 'undo' },
  upload: { ios: 'square.and.arrow.down', android: 'upload_file' },
  waitlist: { ios: 'list.number', android: 'format_list_numbered' },
  // What kind of event, as Mela's Search browses them (decision 1038).
  festival: { ios: 'party.popper', android: 'festival' },
  gig: { ios: 'music.mic', android: 'mic_external_on' },
  clubNight: { ios: 'music.note', android: 'nightlife' },
  theatre: { ios: 'theatermasks', android: 'theater_comedy' },
  sport: { ios: 'sportscourt', android: 'sports_soccer' },
  community: { ios: 'person.2.wave.2', android: 'diversity_3' },
  conference: { ios: 'person.wave.2', android: 'co_present' },
  globe: { ios: 'globe.asia.australia', android: 'public' },
  heart: { ios: 'heart', android: 'favorite' },
} as const satisfies Record<string, SymbolPair>;

export type IconName = keyof typeof ICONS;

/** A theme colour an icon takes: HeroUI Native's tokens, so both themes are right with no branch. */
export type IconTone = Parameters<typeof useThemeColor>[0][number];

export type IconProps = {
  name: IconName;
  /** Points. 20 beside body text, 17 inside a small button, 24 in a tile. */
  size?: number;
  tone?: IconTone;
  weight?: SymbolWeight;
};

/**
 * One of the app's icons in a theme colour. Decorative: whatever holds it names the action or the
 * row for VoiceOver and TalkBack, so the icon itself is hidden from them.
 */
export function Icon({ name, size = 20, tone = 'foreground', weight = 'medium' }: IconProps) {
  const color = useThemeColor(tone);

  return (
    <SymbolView
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      name={ICONS[name]}
      size={size}
      tintColor={color}
      weight={weight}
    />
  );
}
