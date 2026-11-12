import type { BrandColorId } from '@mela/contracts';
import { Column, Img, Row, Section, Text } from 'react-email';

import { useWords } from '../i18n.js';

import { TextLink } from './actions.js';
import { Details, Eyebrow } from './blocks.js';
import { useAccent } from './brand.js';
import { CLASS, COLORS, FONTS, text } from './theme.js';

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
 * The storefront's Stage, carried into the inbox: the organiser's artwork, then the event's name
 * in wide uppercase Archivo on near-black. The artwork brings the colour, as on the event page.
 */
export function EventHero({
  eyebrow,
  eventName,
  imageUrl,
  when,
  venueName,
}: Pick<EventFacts, 'eventName' | 'imageUrl' | 'when' | 'venueName'> & { eyebrow: string }) {
  return (
    <Section style={{ backgroundColor: COLORS.stage }}>
      {imageUrl && (
        <Img
          alt=""
          src={imageUrl}
          style={{ display: 'block', height: 'auto', maxWidth: '100%', width: '100%' }}
          width="600"
        />
      )}
      <Section className="ml-pad" style={{ padding: '28px 32px 30px' }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <Text
          className="ml-hero-title"
          style={{
            color: COLORS.stageInk,
            fontFamily: FONTS.display,
            fontSize: '34px',
            fontStretch: '125%',
            fontWeight: 900,
            letterSpacing: '-0.01em',
            lineHeight: '38px',
            margin: 0,
            overflowWrap: 'anywhere',
            textTransform: 'uppercase',
          }}
        >
          {eventName}
        </Text>
        <Text style={{ ...text.body, color: COLORS.stageMuted, marginTop: '12px' }}>
          {when}
          <br />
          {venueName}
        </Text>
      </Section>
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

const QR_SIZE = 184;

export type TicketStubProps = {
  ticket: EmailTicket;
  position: number;
  count: number;
};

/**
 * The ticket stub, doc 04's motif, kept for issued tickets. The QR code sits on white in every
 * theme, so a scanner always has contrast, and the door code stays text, so an email with images
 * blocked still gets someone in.
 */
export function TicketStub({
  ticket: { name, code, imageId, holderName },
  position,
  count,
}: TicketStubProps) {
  const accent = useAccent();
  const t = useWords();

  return (
    <Section
      className={CLASS.rule}
      style={{ border: `1px solid ${COLORS.line}`, borderRadius: '10px', marginTop: '14px' }}
    >
      <Row>
        <Column style={{ padding: '18px 20px 16px', verticalAlign: 'top' }}>
          <Text className={CLASS.accent} style={{ ...text.label, color: accent }}>
            {t('event.admitOne')}
          </Text>
          <Text className={CLASS.ink} style={{ ...text.title, marginTop: '4px' }}>
            {name}
          </Text>
          {holderName && (
            <Text
              className={CLASS.ink}
              style={{ ...text.small, color: COLORS.ink, marginTop: '2px' }}
            >
              {t('event.holder', { name: holderName })}
            </Text>
          )}
        </Column>
        <Column
          align="right"
          style={{ padding: '18px 20px 16px 0', verticalAlign: 'top', width: '96px' }}
        >
          <Text
            className={CLASS.muted}
            style={{ ...text.small, textAlign: 'right', whiteSpace: 'nowrap' }}
          >
            {t('event.position', { position, count })}
          </Text>
        </Column>
      </Row>
      <Section
        className={CLASS.rule}
        style={{ borderTop: `2px dashed ${COLORS.line}`, padding: '20px', textAlign: 'center' }}
      >
        <Img
          alt={t('event.qrAlt', { name })}
          height={QR_SIZE}
          src={`cid:${imageId}`}
          style={{
            backgroundColor: '#ffffff',
            border: '8px solid #ffffff',
            borderRadius: '6px',
            display: 'block',
            margin: '0 auto',
          }}
          width={QR_SIZE}
        />
        <Text className={CLASS.muted} style={{ ...text.label, marginTop: '14px' }}>
          {t('event.doorCode')}
        </Text>
        <Text
          className={CLASS.ink}
          style={{
            ...text.title,
            fontFamily: FONTS.mono,
            letterSpacing: '0.14em',
            marginTop: '2px',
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
  const weight = isStrong ? { fontWeight: 700 } : {};

  return (
    <Row style={{ marginTop: '10px' }}>
      <Column style={{ verticalAlign: 'top' }}>
        <Text className={CLASS.ink} style={{ ...text.body, ...weight }}>
          {label}
        </Text>
        {detail && (
          <Text className={CLASS.muted} style={text.small}>
            {detail}
          </Text>
        )}
      </Column>
      <Column align="right" style={{ verticalAlign: 'top', width: '110px' }}>
        <Text
          className={CLASS.ink}
          style={{
            ...text.body,
            ...weight,
            fontVariantNumeric: 'tabular-nums',
            textAlign: 'right',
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

/** A receipt: each line, the fee, then the total with any VAT it includes. */
export function Receipt({ lines, bookingFee, total, vat }: ReceiptProps) {
  const t = useWords();

  return (
    <Section
      className={CLASS.panel}
      style={{
        backgroundColor: COLORS.panel,
        borderRadius: '8px',
        marginTop: '16px',
        padding: '6px 18px 16px',
      }}
    >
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
        style={{ borderTop: `1px solid ${COLORS.line}`, marginTop: '14px', paddingTop: '4px' }}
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
