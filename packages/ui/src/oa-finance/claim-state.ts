import { approvalState, type ApprovalState } from '../../../contracts/src/oa-state.ts';

type Snapshot = {
  claimId: string;
  revision: number;
  stateSeq: number;
  state: ApprovalState;
  instanceId?: string;
  checkedAt?: string;
  history?: { seq: number; revision: number; action: string; source?: string }[];
};

/** The detail endpoint supplies ordered history. A notification alone cannot fill a gap. */
export function currentClaim(row: Snapshot, previous?: Snapshot, announced = 0) {
  if (!row.claimId || !approvalState.safeParse(row.state).success ||
      !Number.isSafeInteger(row.stateSeq) || row.stateSeq < announced ||
      !Number.isSafeInteger(row.revision) || row.revision < 1) return false;
  if (!previous) return true;
  if (row.claimId !== previous.claimId || row.revision < previous.revision || row.stateSeq < previous.stateSeq) return false;
  if (row.stateSeq === previous.stateSeq) {
    if (row.revision !== previous.revision) return false;
    if (row.state === previous.state) return true;
    // Outbox progress changes the phase without appending a decision event.
    const sending = ['DRAFT', 'QUEUED', 'SENDING'];
    const before = sending.indexOf(previous.state);
    return before >= 0 && (sending.indexOf(row.state) > before || row.state === 'UNKNOWN' || row.state === 'PENDING');
  }
  if (row.stateSeq === previous.stateSeq + 1) return true;
  const missing = row.history?.filter(event => event.seq > previous.stateSeq);
  return !!missing && missing.length === row.stateSeq - previous.stateSeq &&
    missing.every((event, index) => event.seq === previous.stateSeq + index + 1);
}

export function displayedState(row: Snapshot): ApprovalState {
  if (row.state === 'APPROVED' && (!row.instanceId || !row.checkedAt || !Number.isFinite(Date.parse(row.checkedAt)))) {
    return 'HOLD';
  }
  if (row.state === 'PENDING' && !row.instanceId) return 'UNKNOWN';
  return row.state;
}

export function historyState(event: { action: string; seq: number; source?: string }, row: Snapshot) {
  if (event.action !== 'APPROVED') return event.action;
  if (event.source !== 'verified' || (event.seq === row.stateSeq && displayedState(row) !== 'APPROVED')) return 'HOLD';
  return event.action;
}
