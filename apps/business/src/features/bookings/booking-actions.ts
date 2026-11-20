import type { AppointmentView, WaitlistEntryView } from '@mela/contracts';

/** What a booking's screen can ask its route to do. */
export type BookingActions = {
  onCall: (phone: string) => void;
  onHold: () => void;
  onRelease: () => void;
  onCancel: () => void;
  onEditDetails: () => void;
  onAddAppointment: () => void;
  /** Mark done or not, or remove: the route asks which. */
  onAppointment: (appointment: AppointmentView) => void;
  onLeaveWaitlist: (entry: WaitlistEntryView) => void;
  onOpenDashboard: () => void;
};
