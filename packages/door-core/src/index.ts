/*
 * The door's offline rules (doc 07, doc 23, decision 971), run by the web door and Mela Business
 * alike: the manifest read a page at a time and kept, a scan judged with no signal, the queue sent
 * a batch at a time and the server's answer applied, and a ticket's signature checked on the phone.
 */
export {
  applyManifest,
  applySync,
  arrivals,
  canScanOffline,
  judgeOffline,
  liveAdmission,
  OFFLINE_GRACE_MS,
  passOf,
  rememberAdmission,
  rememberPeople,
  searchTickets,
  type Conflict,
  type DoorState,
  type QueuedScan,
  type ScanInput,
} from './door-state.js';
export { isUnreachable, problemOf } from './door-reply.js';
export { MANIFEST_PAGE_SIZE, readManifest, type PageReply } from './manifest-pages.js';
export { sendQueued, type OutgoingScan, type SendQueuedArgs } from './sync.js';
export { ticketIdFrom } from './verify.js';
