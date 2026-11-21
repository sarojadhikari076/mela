import type { AppointmentView, BookingPaymentView, WaitlistEntryView } from '@mela/contracts';

/** How a quote reaches the family: texted from Mela, or shared from the manager's phone. */
export type QuoteChannel = 'sms' | 'whatsapp' | 'viber' | 'share';

/** What a booking's screen can ask its route to do. */
export type BookingActions = {
  onCall: (phone: string) => void;
  /** Holds a date, moves a hold, or moves an agreed booking's date by its terms. */
  onHold: () => void;
  onRelease: () => void;
  onCancel: () => void;
  onEditDetails: () => void;
  onAddAppointment: () => void;
  /** Mark done or not, or remove: the route asks which. */
  onAppointment: (appointment: AppointmentView) => void;
  onLeaveWaitlist: (entry: WaitlistEntryView) => void;
  onMakeQuote: () => void;
  onShareQuote: (channel: QuoteChannel) => void;
  onAcceptInPerson: () => void;
  /** The family's final guarantee, after agreement (P1g). */
  onChangePlates: () => void;
  onSchedule: () => void;
  onRecordPayment: () => void;
  onOpenSheet: () => void;
  onShareFamilyPage: () => void;
} & PaymentActions;

/** What a payment's row can ask: money seen, its receipt shared, or voided (decision 724). */
export type PaymentActions = {
  onMoneySeen: (payment: BookingPaymentView) => void;
  onShareReceipt: (payment: BookingPaymentView) => void;
  onVoidPayment: (payment: BookingPaymentView) => void;
};
