-- An organiser's pushes (decision 1016): an event's first sale, a ticket selling out, a new issue.
ALTER TYPE "push_kind" ADD VALUE 'FIRST_SALE';
ALTER TYPE "push_kind" ADD VALUE 'SOLD_OUT';
ALTER TYPE "push_kind" ADD VALUE 'NEW_ISSUE';
