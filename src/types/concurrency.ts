export type LockMode =
  | 'none'
  | 'mutex'
  | 'semaphore'
  | 'deadlock-bug'
  | 'lock-ordering';

export type ThreadActionType =
  | 'LOCK_ACQUIRE'
  | 'LOCK_WAIT'
  | 'READ'
  | 'WRITE'
  | 'LOCK_RELEASE'
  | 'SUCCESS'
  | 'REJECTED'
  | 'DEADLOCK';

export interface ConcurrencySimConfig {
  /** Initial coupon stock in shared memory (1 - 5) */
  initialStock: number;
  /** Number of concurrent request threads (2 - 6) */
  threadCount: number;
  /** Synchronization strategy */
  lockMode: LockMode;
  /** Permit count when lockMode === 'semaphore' */
  semaphorePermits: number;
}

export interface ThreadStepEvent {
  id: string;
  index: number;
  tick: number;
  threadId: string;
  action: ThreadActionType;
  shortLabel: string;
  label: string;
  stockBefore: number;
  stockAfter: number;
  issuedAfter: number;
  /** Snapshot of lock ownership after this step (e.g. "Mutex: T1" or "A: T1, B: T2") */
  lockSnapshot: string;
  explanation: string;
  csTip: string;
}

export interface ConcurrencySimResult {
  runId: number;
  config: ConcurrencySimConfig;
  threadIds: string[];
  events: ThreadStepEvent[];
  finalStock: number;
  issuedCount: number;
  oversoldCount: number;
  rejectedCount: number;
  waitEventsCount: number;
  deadlocked: boolean;
  totalTicks: number;
  summary: string;
}

export interface ConcurrencyChallenge {
  id: string;
  title: string;
  goal: string;
  hint: string;
  check: (result: ConcurrencySimResult, config: ConcurrencySimConfig) => boolean;
}

export interface ConcurrencyStressSummary {
  trials: number;
  safeRuns: number;
  oversoldRuns: number;
  deadlockedRuns: number;
  totalOversold: number;
  bugRatePct: number;
  verdict: string;
}

