import type { BrandColorId } from '@mela/contracts';
import { Column, Heading as EmailHeading, Hr, Img, Row, Section, Text } from 'react-email';

import { useLanguage, useWords } from '../i18n.js';

import { TextLink } from './actions.js';
import { Details, Eyebrow } from './blocks.js';
import { useAccent } from './brand.js';
import { CLASS, COLORS, COLUMN_WIDTH, FONTS, labelIn, LAYOUT, text } from './theme.js';

/** What every email about an event says about it. */
export type EventFacts = {
  eventName: string;
  /** The organiser's colour. Left out keeps the house red, as Mela's own emails do. */
  brand?: BrandColorId;
  /** Null when the event has no artwork. */
  imageUrl: string | null;
  when: string;
  venueName: string;
  venueAddress: string;
  directionsUrl: string;
  calendarUrl: string;
};

/**
 * The poster, then the event's name as the storefront's Stage sets it: wide uppercase Archivo,
 * the email's `h1`. It sits on the page like everything else, so a client that inverts colours
 * can't turn it into a light band over a dark email; the artwork brings the colour.
 */
export function EventHero({
  eyebrow,
  eventName,
  imageUrl,
  when,
  venueName,
}: Pick<EventFacts, 'eventName' | 'imageUrl' | 'when' | 'venueName'> & { eyebrow: string }) {
  return (
    <Section style={{ padding: `24px ${LAYOUT.gutter} 0` }}>
      {imageUrl && (
        <Img
          alt=""
          src={imageUrl}
          style={{
            borderRadius: LAYOUT.radius,
            display: 'block',
            height: 'auto',
            marginBottom: '28px',
            maxWidth: '100%',
            width: '100%',
          }}
          width={String(COLUMN_WIDTH)}
        />
      )}
      <Eyebrow>{eyebrow}</Eyebrow>
      <EmailHeading
        as="h1"
        className={`${CLASS.ink} ${CLASS.display}`}
        style={{ ...text.display, fontStretch: '125%' }}
      >
        {eventName}
      </EmailHeading>
      <Text
        className={CLASS.muted}
        style={{ ...text.body, color: COLORS.muted, marginTop: '10px' }}
      >
        {when}
        <br />
        {venueName}
      </Text>
    </Section>
  );
}

/** When and where, each with the one thing a person does next with it. */
export function EventFactList({
  when,
  venueName,
  venueAddress,
  directionsUrl,
  calendarUrl,
}: Omit<EventFacts, 'eventName' | 'imageUrl'>) {
  const t = useWords();

  return (
    <Details
      rows={[
        {
          label: t('event.when'),
          value: (
            <>
              {when}
              <br />
              <TextLink href={calendarUrl}>{t('event.addToCalendar')}</TextLink>
            </>
          ),
        },
        {
          label: t('event.where'),
          value: (
            <>
              {venueName}
              {venueAddress && (
                <>
                  <br />
                  <span className={CLASS.muted} style={{ color: COLORS.muted, fontWeight: 400 }}>
                    {venueAddress}
                  </span>
                </>
              )}
              <br />
              <TextLink href={directionsUrl}>{t('event.directions')}</TextLink>
            </>
          ),
        },
      ]}
    />
  );
}

export type EmailTicket = {
  name: string;
  /** Read out at the door when a screen won't scan. */
  code: string;
  /** Which inline attachment holds its QR code. */
  imageId: string;
  /** Only when someone other than the buyer was named. */
  holderName: string | null;
};

const QR_SIZE = 200;

export type TicketStubProps = {
  ticket: EmailTicket;
  position: number;
  count: number;
};

/**
 * The ticket, doc 04's stub, as a pass: the one panel in an email that carries tickets, because a
 * ticket is a thing you hold. Its strip is the brand colour with white words, which every brand
 * colour passes AA with by design; the colour as words on the grey panel would not. The QR code
 * sits on its own white tile in every theme, so a scanner always has contrast and a quiet zone,
 * and the door code stays text, so an email with images blocked still gets someone in.
 */
export function TicketStub({
  ticket: { name, code, imageId, holderName },
  position,
  count,
}: TicketStubProps) {
  const accent = useAccent();
  const t = useWords();
  const label = labelIn(useLanguage());
  const onStrip = { ...label, color: COLORS.onAccent, lineHeight: '20px' };

  return (
    <Section
      className={CLASS.panel}
      style={{ backgroundColor: COLORS.panel, borderRadius: LAYOUT.radius, marginTop: '16px' }}
    >
      <Row
        style={{
          backgroundColor: accent,
          borderRadius: `${LAYOUT.radius} ${LAYOUT.radius} 0 0`,
        }}
      >
        <Column style={{ padding: '10px 0 10px 20px', verticalAlign: 'middle' }}>
          <Text style={onStrip}>{t('event.admitOne')}</Text>
        </Column>
        <Column align="right" style={{ padding: '10px 20px 10px 12px', verticalAlign: 'middle' }}>
          <Text
            style={{
              ...onStrip,
              fontWeight: 500,
              letterSpacing: '0.02em',
              textAlign: 'right',
              textTransform: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {t('event.position', { position, count })}
          </Text>
        </Column>
      </Row>
      <Section style={{ padding: '18px 20px 24px' }}>
        <Text className={CLASS.ink} style={text.title}>
          {name}
        </Text>
        {holderName && (
          <Text className={CLASS.muted} style={{ ...text.small, marginTop: '2px' }}>
            {t('event.holder', { name: holderName })}
          </Text>
        )}
        <Hr
          className={CLASS.tear}
          style={{ border: 'none', borderTop: `2px dashed ${COLORS.tear}`, margin: '20px 0 24px' }}
        />
        <Img
          alt={t('event.qrAlt', { name })}
          height={QR_SIZE}
          src={`cid:${imageId}`}
          style={{
            backgroundColor: '#ffffff',
            border: '12px solid #ffffff',
            borderRadius: LAYOUT.radius,
            display: 'block',
            margin: '0 auto',
          }}
          width={QR_SIZE}
        />
        <Text className={CLASS.muted} style={{ ...label, marginTop: '18px', textAlign: 'center' }}>
          {t('event.doorCode')}
        </Text>
        <Text
          className={CLASS.ink}
          style={{
            ...text.title,
            fontFamily: FONTS.mono,
            fontSize: '20px',
            letterSpacing: '0.16em',
            marginTop: '4px',
            paddingLeft: '0.16em',
            textAlign: 'center',
          }}
        >
          {code}
        </Text>
      </Section>
    </Section>
  );
}

export type ReceiptLine = { name: string; quantity: number; choices: string[]; total: string };

export type ReceiptRowProps = {
  label: string;
  detail?: string;
  value: string;
  isStrong?: boolean;
};

function ReceiptRow({ label, detail, value, isStrong = false }: ReceiptRowProps) {
  const size = isStrong ? { fontSize: '18px', fontWeight: 700, lineHeight: '26px' } : {};

  return (
    <Row style={{ marginTop: isStrong ? '0' : '12px' }}>
      <Column style={{ verticalAlign: 'top' }}>
        <Text className={CLASS.ink} style={{ ...text.body, ...size }}>
          {label}
        </Text>
        {detail && (
          <Text className={CLASS.muted} style={text.small}>
            {detail}
          </Text>
        )}
      </Column>
      <Column align="right" style={{ paddingLeft: '16px', verticalAlign: 'top', width: '120px' }}>
        <Text
          className={CLASS.ink}
          style={{
            ...text.body,
            ...size,
            fontVariantNumeric: 'tabular-nums',
            textAlign: 'right',
            whiteSpace: 'nowrap',
          }}
        >
          {value}
        </Text>
      </Column>
    </Row>
  );
}

export type ReceiptProps = {
  lines: readonly ReceiptLine[];
  bookingFee: string | null;
  total: string;
  vat: string | null;
};

/**
 * A receipt as a till prints one: each line with its amount at the right edge, the fee, then a
 * hairline and the total. No panel, so the amounts line up with everything else on the page.
 */
export function Receipt({ lines, bookingFee, total, vat }: ReceiptProps) {
  const t = useWords();

  return (
    <Section style={{ marginTop: '8px' }}>
      {lines.map(({ name, quantity, choices, total: lineTotal }) => (
        <ReceiptRow
          key={`${name}-${choices.join()}`}
          label={`${String(quantity)} × ${name}`}
          value={lineTotal}
          {...(choices.length > 0 && { detail: choices.join(', ') })}
        />
      ))}
      {bookingFee && <ReceiptRow label={t('event.bookingFee')} value={bookingFee} />}
      <Section
        className={CLASS.rule}
        style={{ borderTop: `1px solid ${COLORS.line}`, marginTop: '16px', paddingTop: '14px' }}
      >
        <ReceiptRow isStrong label={t('event.totalPaid')} value={total} />
        {vat && (
          <Text className={CLASS.muted} style={{ ...text.small, marginTop: '2px' }}>
            {t('event.includesVat', { vat })}
          </Text>
        )}
      </Section>
    </Section>
  );
}
