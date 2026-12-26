export type InfraScenarioMode =
  | 'rate-limiter'
  | 'no-circuit-breaker'
  | 'circuit-breaker'
  | 'autoscaling';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF-OPEN';

export interface InfraSimConfig {
  mode: InfraScenarioMode;
  /** Token Bucket max tokens (2 - 8) */
  bucketCapacity: number;
  /** Incoming burst request count (6 - 14) */
  burstRequests: number;
  /** Circuit breaker consecutive failure threshold (2 - 4) */
  failureThreshold: number;
}

export interface InfraStepEvent {
  id: string;
  index: number;
  step: number;
  phase: 'OK' | 'LIMIT' | 'OPEN' | 'FAIL' | 'SCALE';
  badge: string;
  latencyMs: number;
  /** Optional snapshot values depending on scenario */
  tokensLeft?: number;
  circuitState?: CircuitState;
  instances?: number;
  cpuPct?: number;
  label: string;
  explanation: string;
  csTip: string;
}

export interface InfraSimResult {
  runId: number;
  config: InfraSimConfig;
  events: InfraStepEvent[];
  allowedCount: number;
  rateLimitedCount: number;
  fastFailedCount: number;
  timeoutCount: number;
  peakInstances: number;
  circuitOpened: boolean;
  circuitRecovered: boolean;
  avgLatencyMs: number;
  summary: string;
}

export interface InfraChallenge {
  id: string;
  title: string;
  goal: string;
  hint: string;
  check: (result: InfraSimResult, config: InfraSimConfig) => boolean;
}
