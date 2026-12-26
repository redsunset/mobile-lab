export type NetworkNodeId =
  | 'browser'
  | 'dns'
  | 'lb'
  | 'server-a'
  | 'server-b';

export type ProtocolPhase = 'DNS' | 'TCP' | 'TLS' | 'HTTP' | 'ERROR';

export type LoadBalancerStrategy = 'round-robin' | 'health-failover';

export interface NetworkSimConfig {
  /** Base one-way network latency in milliseconds (10 - 200ms) */
  baseLatencyMs: number;
  /** Packet drop probability in percent (0 - 60%) */
  packetLossPct: number;
  /** Whether DNS entry is already cached in OS/Browser */
  dnsCached: boolean;
  /** Enable HTTPS (TLS 1.3 handshake) */
  useTls: boolean;
  /** Whether App Server A is healthy */
  serverAHealthy: boolean;
  /** Whether App Server B is healthy */
  serverBHealthy: boolean;
  /** Load balancer health-check failover toggle */
  lbStrategy: LoadBalancerStrategy;
  /** Deterministically drop the first TCP SYN packet to observe RTO retransmission */
  forceDropSyn: boolean;
  /** Deterministic seed for reproducible runs, or null for random */
  seed: number | null;
}

export interface PacketHeaderField {
  key: string;
  value: string;
}

export interface NetworkHopEvent {
  id: string;
  index: number;
  phase: ProtocolPhase;
  label: string;
  from: NetworkNodeId;
  to: NetworkNodeId;
  /** Duration of this single hop in ms */
  durationMs: number;
  /** Cumulative start time in ms */
  startMs: number;
  /** Cumulative end time in ms */
  endMs: number;
  /** Whether this packet was dropped in transit */
  dropped: boolean;
  /** Whether this hop is a retransmission after a drop */
  retransmission: boolean;
  /** HTTP or protocol status badge */
  badge: string;
  /** Plain-language Korean explanation for CS undergraduates */
  explanation: string;
  /** Deeper CS concept note */
  csTip: string;
  /** Structured header/frame details for the inspector */
  headers: PacketHeaderField[];
}

export interface LatencyBreakdownMetrics {
  dnsMs: number;
  tcpMs: number;
  tlsMs: number;
  httpMs: number;
  totalMs: number;
}

export interface NetworkSimResult {
  requestId: number;
  endpoint: string;
  succeeded: boolean;
  httpStatus: number | null;
  targetServer: 'server-a' | 'server-b' | null;
  droppedCount: number;
  retransmitCount: number;
  events: NetworkHopEvent[];
  breakdown: LatencyBreakdownMetrics;
  summary: string;
}

export interface NetworkChallenge {
  id: string;
  title: string;
  goal: string;
  hint: string;
  check: (result: NetworkSimResult, config: NetworkSimConfig) => boolean;
}
