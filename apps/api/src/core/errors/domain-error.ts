/**
 * The base for every expected business failure. Modules throw a subclass, and the
 * problem-details filter turns it into a response in one place.
 */
export abstract class DomainError extends Error {
  /** A stable identifier for clients, such as `INSUFFICIENT_CAPACITY`. */
  abstract readonly code: string;
  abstract readonly status: number;
  abstract readonly title: string;

  constructor(
    readonly detail?: string,
    readonly meta?: Record<string, unknown>,
  ) {
    super(detail);
    this.name = new.target.name;
  }
}
