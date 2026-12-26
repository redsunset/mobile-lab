export type CachePolicy = 'lru' | 'fifo' | 'lfu';

export type CacheScenarioMode =
  | 'eviction'
  | 'stampede-bug'
  | 'stampede-protected';

export interface CacheSimConfig {
  mode: CacheScenarioMode;
  policy: CachePolicy;
  /** Number of slots in memory cache (2 - 5) */
  capacity: number;
  /** Sequence of requested coupon keys for eviction simulation */
  sequence: string[];
  /** Number of concurrent requests hitting an expired hot key in stampede mode (4 - 12) */
  stampedeConcurrency: number;
}

export interface CacheSlotSnapshot {
  key: string;
  insertedAt: number;
  lastUsedAt: number;
  accessCount: number;
  isHot?: boolean;
}

export type CacheStepOutcome =
  | 'HIT'
  | 'MISS'
  | 'EVICT'
  | 'COALESCED'
  | 'DB_SPIKE';

export interface CacheStepEvent {
  id: string;
  index: number;
  step: number;
  key: string;
  outcome: CacheStepOutcome;
  evictedKey: string | null;
  latencyMs: number;
  dbQueryFired: boolean;
  slotsAfter: CacheSlotSnapshot[];
  label: string;
  explanation: string;
  csTip: string;
}

export interface CacheSimResult {
  runId: number;
  config: CacheSimConfig;
  events: CacheStepEvent[];
  hits: number;
  misses: number;
  evictions: number;
  dbQueries: number;
  coalescedCount: number;
  hitRatePct: number;
  avgLatencyMs: number;
  summary: string;
}

export interface CacheChallenge {
  id: string;
  title: string;
  goal: string;
  hint: string;
  check: (result: CacheSimResult, config: CacheSimConfig) => boolean;
}
