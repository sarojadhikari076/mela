# 0004. Side effects leave through a transactional outbox

**Status:** Accepted · Log: 010

## Context

A paid order must send its tickets; a refund must email the buyer; a payment must text a palace
family their receipt. Sending from inside the request either holds the transaction open on a
network call or risks a committed order with no email when the process dies in between.

## Decision

A use case writes an `outbox_event` row in the same transaction as the change. A relay in the
worker publishes pending rows to BullMQ every few seconds, with the event's id as the job id, so a
repeat publish adds no second job. Handlers subscribe through `DomainEventRegistry`, retry with
backoff, and are idempotent, because delivery is at least once. Texts and emails that cost money
are recorded before the gateway is asked, so a retry sends nothing twice.

## Consequences

- A crash can never leave a paid order with no ticket email queued.
- Handlers must tolerate replays; tests replay them.
- The worker is on the critical path for delivery, so its health is part of `/health/ready`.
