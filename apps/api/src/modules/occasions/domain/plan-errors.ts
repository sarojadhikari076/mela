import { DomainError } from '#core/errors/domain-error.js';

export class PlanTaskNotFoundError extends DomainError {
  readonly code = 'PLAN_TASK_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This function’s plan has no such task';
}

export class PlanTaskLimitError extends DomainError {
  readonly code = 'PLAN_TASK_LIMIT';
  readonly status = 422;
  readonly title = 'A plan can hold sixty tasks. Remove some done ones first';
}

/** An assignee who isn't one of this function's members now. */
export class AssigneeNotFoundError extends DomainError {
  readonly code = 'ASSIGNEE_NOT_FOUND';
  readonly status = 422;
  readonly title = 'Choose someone on this function';
}
