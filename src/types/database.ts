export type DatabaseScenarioMode =
  | 'btree-point'
  | 'full-scan'
  | 'btree-range'
  | 'btree-insert'
  | 'tx-dirty-read'
  | 'tx-mvcc-safe';

export interface DatabaseSimConfig {
  mode: DatabaseScenarioMode;
  /** Target coupon_id for point lookup (10 - 120, step 10) */
  targetKey: number;
  /** Range start key for BETWEEN lookup */
  rangeStart: number;
  /** Range end key for BETWEEN lookup */
  rangeEnd: number;
  /** Dynamically inserted keys for btree-insert mode */
  insertedKeys: number[];
}

export interface BTreeNodeView {
  id: string;
  level: 'root' | 'leaf';
  keys: number[];
  nextLeafId?: string;
}

export interface DatabaseStepEvent {
  id: string;
  index: number;
  step: number;
  phase: 'INDEX' | 'DISK' | 'TX' | 'ERROR' | 'OK';
  activeNodeId: string | null;
  ioCost: number;
  label: string;
  explanation: string;
  csTip: string;
  sqlPreview: string;
}

export interface DatabaseSimResult {
  runId: number;
  config: DatabaseSimConfig;
  treeNodes: BTreeNodeView[];
  events: DatabaseStepEvent[];
  visitedNodeIds: string[];
  matchedKeys: number[];
  totalDiskIo: number;
  /** Projected disk page reads on a 1,000,000-row production table */
  projected1MTableIo: number;
  dirtyReadOccurred: boolean;
  splitCount: number;
  summary: string;
}

export interface DatabaseChallenge {
  id: string;
  title: string;
  goal: string;
  hint: string;
  check: (result: DatabaseSimResult, config: DatabaseSimConfig) => boolean;
}
