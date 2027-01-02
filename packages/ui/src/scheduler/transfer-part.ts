// What writes and reads a scheduler's files (`scheduler-transfer`), as a part every scheduler of the
// page shares: loaded when a file is first exported or imported, and asked for at idle by a scheduler
// whose bar offers an export.
//
// One part, not one a scheduler: a part of its own is never «already in» for the next scheduler, so
// each one mounted would queue a request for idle time, and a request waiting for idle holds the
// scheduler it was made for. A hundred mounted and removed before the browser was idle were a
// hundred kept until it was.

import { lazyPart } from '../shared/lazy-part';

export const transferPart = lazyPart(() => import('./scheduler-transfer'));
