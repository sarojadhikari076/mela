import { DomainError } from '#core/errors/domain-error.js';

export class GateRequiredError extends DomainError {
  readonly code = 'GATE_REQUIRED';
  readonly status = 422;
  readonly title = 'Choose which gate you’re scanning at';
}

export class GateNotFoundError extends DomainError {
  readonly code = 'GATE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'That gate is closed or doesn’t exist';
}

export class GateNotAssignedError extends DomainError {
  readonly code = 'GATE_NOT_ASSIGNED';
  readonly status = 403;
  readonly title = 'You’re not assigned to this gate';
}

export class GateNameTakenError extends DomainError {
  readonly code = 'GATE_NAME_TAKEN';
  readonly status = 409;
  readonly title = 'This event already has a gate with that name';
}

export class GateLimitError extends DomainError {
  readonly code = 'GATE_LIMIT';
  readonly status = 409;
  readonly title = 'This event has as many gates as it can have';
}

export class TicketNotForEventError extends DomainError {
  readonly code = 'TICKET_TYPE_NOT_FOUND';
  readonly status = 422;
  readonly title = 'One of those tickets isn’t on this event';
}

export class NotDoorStaffError extends DomainError {
  readonly code = 'NOT_DOOR_STAFF';
  readonly status = 422;
  readonly title =
    'Only event managers and door staff are assigned to an event. Everyone else can already see it.';
}

/** An event manager could otherwise hand themselves, or a colleague, any event. */
export class ManagerAssignmentRefusedError extends DomainError {
  readonly code = 'MANAGER_ASSIGNMENT_REFUSED';
  readonly status = 403;
  readonly title = 'Only an owner or admin can choose who manages an event';
}

/** More people than a ticket admits: one for a ticket, N for a household's pass (decision 930). */
export class PeopleAbovePassError extends DomainError {
  readonly code = 'PEOPLE_ABOVE_PASS';
  readonly status = 422;
  readonly title = 'That is more people than this pass lets in';
}

/** A late arrival for a household whose pass has let in all it admits. */
export class PassFullError extends DomainError {
  readonly code = 'PASS_FULL';
  readonly status = 409;
  readonly title = 'This pass has let in everyone it admits';
}

/** An admission that isn't this event's, or was undone. */
export class AdmissionNotFoundError extends DomainError {
  readonly code = 'ADMISSION_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such admission at this event';
}
