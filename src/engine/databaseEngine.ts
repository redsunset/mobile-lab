import type {
  BTreeNodeView,
  DatabaseSimConfig,
  DatabaseSimResult,
  DatabaseStepEvent,
} from '../types/database';

export const DEFAULT_DATABASE_CONFIG: DatabaseSimConfig = {
  mode: 'btree-point',
  targetKey: 90,
  rangeStart: 40,
  rangeEnd: 90,
  insertedKeys: [25, 35],
};

/**
 * Clean 2-level B+Tree over 12 coupon records (IDs 10..120) distributed across 4 leaf pages.
 * Root keys act as routing separators: <40 -> leaf-0, 40..60 -> leaf-1, 70..90 -> leaf-2, >=100 -> leaf-3.
 */
export const COUPON_BTREE_NODES: BTreeNodeView[] = [
  { id: 'root', level: 'root', keys: [40, 70, 100] },
  { id: 'leaf-0', level: 'leaf', keys: [10, 20, 30], nextLeafId: 'leaf-1' },
  { id: 'leaf-1', level: 'leaf', keys: [40, 50, 60], nextLeafId: 'leaf-2' },
  { id: 'leaf-2', level: 'leaf', keys: [70, 80, 90], nextLeafId: 'leaf-3' },
  { id: 'leaf-3', level: 'leaf', keys: [100, 110, 120] },
];

const LEAVES = COUPON_BTREE_NODES.filter((n) => n.level === 'leaf');

function routeLeafIndex(key: number): number {
  if (key < 40) return 0;
  if (key < 70) return 1;
  if (key < 100) return 2;
  return 3;
}

export function runDatabaseSimulation(
  config: DatabaseSimConfig,
  runId: number
): DatabaseSimResult {
  const events: DatabaseStepEvent[] = [];
  const visitedNodeIds: string[] = [];
  let totalDiskIo = 0;

  const push = (
    draft: Omit<DatabaseStepEvent, 'id' | 'index' | 'step'>
  ) => {
    totalDiskIo += draft.ioCost;
    if (draft.activeNodeId && !visitedNodeIds.includes(draft.activeNodeId)) {
      visitedNodeIds.push(draft.activeNodeId);
    }
    events.push({
      id: `db-${runId}-ev-${events.length}`,
      index: events.length,
      step: events.length + 1,
      ...draft,
    });
  };

  // Mode 1: B+Tree Point Lookup
  if (config.mode === 'btree-point') {
    const sql = `SELECT * FROM coupons WHERE coupon_id = ${config.targetKey};`;
    const leafIdx = routeLeafIndex(config.targetKey);
    const leaf = LEAVES[leafIdx];
    const found = leaf.keys.includes(config.targetKey);

    push({
      phase: 'INDEX',
      activeNodeId: 'root',
      ioCost: 1,
      label: `Root 노드 탐색 → 분기 키 [40, 70, 100] 비교`,
      explanation: `목표 키 ${config.targetKey}을 Root 노드의 기준 키 [40, 70, 100]과 이진 비교해 바로 Leaf #${leafIdx + 1} 포인터로 내려갑니다.`,
      csTip:
        'B+Tree는 한 노드에 수백 개의 키를 담을 수 있어(높은 Fan-out), 데이터가 100만 건이어도 트리 높이가 보통 3~4에 불과합니다.',
      sqlPreview: sql,
    });

    push({
      phase: found ? 'OK' : 'ERROR',
      activeNodeId: leaf.id,
      ioCost: 1,
      label: found
        ? `Leaf #${leafIdx + 1}에서 키 ${config.targetKey} 즉시 발견! (총 2 I/O)`
        : `Leaf #${leafIdx + 1} 탐색 완료 → 키 ${config.targetKey} 없음`,
      explanation: found
        ? `다른 디스크 페이지를 전혀 읽지 않고 Leaf #${leafIdx + 1}([${leaf.keys.join(', ')}])에서 단 2번의 페이지 I/O로 레코드를 찾았습니다.`
        : `정확한 리프 페이지까지 2번 만에 도달해 해당 키가 없음을 즉시 확정했습니다.`,
      csTip:
        'InnoDB(MySQL)의 기본 인덱스인 Clustered B+Tree는 리프 노드에 실제 행 데이터를 저장해 추가 디스크 점프를 줄입니다.',
      sqlPreview: sql,
    });

    return {
      runId,
      config,
      treeNodes: COUPON_BTREE_NODES,
      events,
      visitedNodeIds,
      matchedKeys: found ? [config.targetKey] : [],
      totalDiskIo,
      projected1MTableIo: 3,
      dirtyReadOccurred: false,
      splitCount: 0,
      summary: `B+Tree Index Scan 성공! 단 ${totalDiskIo}회 페이지 I/O로 조회 완료 (100만 건 기준 약 3회 I/O).`,
    };
  }

  // Mode 2: Full Table Scan
  if (config.mode === 'full-scan') {
    const sql = `SELECT * FROM coupons WHERE coupon_id = ${config.targetKey}; -- NO INDEX`;
    const matched: number[] = [];

    for (let i = 0; i < LEAVES.length; i += 1) {
      const leaf = LEAVES[i];
      const hit = leaf.keys.includes(config.targetKey);
      if (hit) matched.push(config.targetKey);

      push({
        phase: hit ? 'OK' : 'DISK',
        activeNodeId: leaf.id,
        ioCost: 1,
        label: hit
          ? `Page #${i + 1} 스캔 → 키 ${config.targetKey} 발견 (계속 끝까지 스캔)`
          : `Page #${i + 1} 전체 스캔 ([${leaf.keys.join(', ')}]) → 일치 없음`,
        explanation: hit
          ? `Page #${i + 1}에서 일치하는 레코드를 찾았지만, 인덱스가 없어 나머지 페이지도 모두 확인해야 합니다.`
          : `인덱스가 없으므로 디스크의 Page #${i + 1}을 메모리로 올려 모든 레코드를 하나씩 비교합니다.`,
        csTip:
          'Full Table Scan은 시간 복잡도 O(N)입니다. 데이터가 100만 건이면 약 10,000개 이상의 디스크 페이지를 전부 읽어야 해 DB CPU와 I/O가 급증합니다.',
        sqlPreview: sql,
      });
    }

    return {
      runId,
      config,
      treeNodes: COUPON_BTREE_NODES,
      events,
      visitedNodeIds,
      matchedKeys: matched,
      totalDiskIo,
      projected1MTableIo: 10000,
      dirtyReadOccurred: false,
      splitCount: 0,
      summary: `Full Table Scan 완료: 모든 디스크 페이지(${totalDiskIo}회 I/O)를 스캔했습니다 (100만 건 기준 약 10,000회 I/O).`,
    };
  }

  // Mode 3: B+Tree Range Scan (Sibling Linked List Traversal!)
  if (config.mode === 'btree-range') {
    const low = Math.min(config.rangeStart, config.rangeEnd);
    const high = Math.max(config.rangeStart, config.rangeEnd);
    const sql = `SELECT * FROM coupons WHERE coupon_id BETWEEN ${low} AND ${high};`;
    const startLeafIdx = routeLeafIndex(low);
    const matched: number[] = [];

    push({
      phase: 'INDEX',
      activeNodeId: 'root',
      ioCost: 1,
      label: `Root 탐색 → 범위 시작 키(${low}) 위치 Leaf #${startLeafIdx + 1}로 이동`,
      explanation: `범위 검색의 시작점(${low})을 찾기 위해 Root에서 단 한 번만 트리를 타고 내려갑니다.`,
      csTip:
        'Hash 인덱스는 동등(=) 비교만 가능하지만, B+Tree는 키가 정렬되어 있어 BETWEEN, >, <, ORDER BY 범위 검색에 압도적으로 유리합니다.',
      sqlPreview: sql,
    });

    for (let idx = startLeafIdx; idx < LEAVES.length; idx += 1) {
      const leaf = LEAVES[idx];
      const inRange = leaf.keys.filter((k) => k >= low && k <= high);
      matched.push(...inRange);
      const stopHere = leaf.keys[leaf.keys.length - 1] >= high;

      push({
        phase: 'OK',
        activeNodeId: leaf.id,
        ioCost: 1,
        label:
          idx === startLeafIdx
            ? `Leaf #${idx + 1} 스캔 → [${inRange.join(', ') || '없음'}] 수집`
            : `리프 포인터(→)로 Leaf #${idx + 1} 이동 → [${inRange.join(', ') || '없음'}] 수집`,
        explanation:
          idx === startLeafIdx
            ? `시작 리프 노드에서 범위 내 키를 읽고, 끝 값(${high})에 도달하지 않았다면 옆 리프 포인터를 따라갑니다.`
            : `Root로 다시 올라가지 않고 리프 노드 간 연결 리스트(Sibling Pointer)를 따라 옆 페이지를 순차 읽기했습니다.`,
        csTip:
          'B-Tree가 아닌 B+Tree를 DB가 쓰는 핵심 이유: 모든 데이터가 리프 노드에 정렬·연결되어 있어 범위 검색 시 순차 디스크 I/O가 가능합니다.',
        sqlPreview: sql,
      });

      if (stopHere) break;
    }

    return {
      runId,
      config,
      treeNodes: COUPON_BTREE_NODES,
      events,
      visitedNodeIds,
      matchedKeys: matched,
      totalDiskIo,
      projected1MTableIo: 5,
      dirtyReadOccurred: false,
      splitCount: 0,
      summary: `B+Tree 범위 검색 성공! 리프 연결 리스트를 따라 ${matched.length}건([${matched.join(', ')}])을 ${totalDiskIo}회 I/O로 조회했습니다.`,
    };
  }

  // Mode 3.5: Dynamic B+Tree INSERT & Leaf Node Split (Max 3 keys per leaf)
  if (config.mode === 'btree-insert') {
    const MAX_LEAF_KEYS = 3;
    const dynamicLeaves: Array<{ id: string; keys: number[] }> = [
      { id: 'leaf-0', keys: [10, 20] },
      { id: 'leaf-1', keys: [40, 50] },
      { id: 'leaf-2', keys: [70, 80] },
    ];
    let rootKeys = [40, 70];
    let splitCount = 0;
    const insertedActual: number[] = [];

    const findTargetLeafIdx = (k: number) => {
      for (let i = 0; i < rootKeys.length; i += 1) {
        if (k < rootKeys[i]) return i;
      }
      return dynamicLeaves.length - 1;
    };

    for (const rawKey of config.insertedKeys) {
      const sql = `INSERT INTO coupons (coupon_id) VALUES (${rawKey});`;
      const leafIdx = findTargetLeafIdx(rawKey);
      const leaf = dynamicLeaves[leafIdx];

      if (leaf.keys.includes(rawKey)) {
        push({
          phase: 'ERROR',
          activeNodeId: leaf.id,
          ioCost: 1,
          label: `INSERT ${rawKey} 중복 키(Duplicate PK) 거절`,
          explanation: `Leaf #${leafIdx + 1}에 이미 ${rawKey}가 존재해 기본 키(Primary Key) 중복 제약에 걸렸습니다.`,
          csTip: 'B+Tree 유니크 인덱스는 삽입 시 리프 페이지에서 중복 여부를 O(log N)으로 즉시 검사합니다.',
          sqlPreview: sql,
        });
        continue;
      }

      leaf.keys.push(rawKey);
      leaf.keys.sort((a, b) => a - b);
      insertedActual.push(rawKey);

      if (leaf.keys.length <= MAX_LEAF_KEYS) {
        push({
          phase: 'OK',
          activeNodeId: leaf.id,
          ioCost: 2,
          label: `INSERT ${rawKey} → Leaf #${leafIdx + 1} 정렬 삽입 ([${leaf.keys.join(', ')}])`,
          explanation: `Leaf #${leafIdx + 1}에 여유 공간이 있어 키 ${rawKey}를 정렬 순서대로 삽입했습니다 (${leaf.keys.length}/${MAX_LEAF_KEYS}칸).`,
          csTip: '페이지에 여유 공간이 있는 동안은 분할 없이 빠르게 삽입되지만, 가득 차면 페이지 분할(Page Split) 비용이 발생합니다.',
          sqlPreview: sql,
        });
      } else {
        // Real B+Tree Leaf Split!
        splitCount += 1;
        const mid = Math.floor(leaf.keys.length / 2); // 2
        const leftKeys = leaf.keys.slice(0, mid);
        const rightKeys = leaf.keys.slice(mid);
        const promotedKey = rightKeys[0];

        leaf.keys = leftKeys;
        const newLeafId = `leaf-split-${splitCount}`;
        dynamicLeaves.splice(leafIdx + 1, 0, {
          id: newLeafId,
          keys: rightKeys,
        });
        rootKeys = [...rootKeys, promotedKey].sort((a, b) => a - b);

        push({
          phase: 'INDEX',
          activeNodeId: newLeafId,
          ioCost: 4,
          label: `INSERT ${rawKey} → 페이지 가득 참! Leaf 분할 & 키 ${promotedKey} Root 승격`,
          explanation: `Leaf #${leafIdx + 1}이 최대 용량(${MAX_LEAF_KEYS}칸)을 넘어 [${leftKeys.join(', ')}]와 [${rightKeys.join(', ')}] 두 페이지로 분할되었고, 오른쪽 첫 키 ${promotedKey}가 Root로 복사 승격(Copy-Up)되었습니다.`,
          csTip: 'UUID처럼 랜덤한 PK를 쓰면 중간 리프 페이지가 자주 분할(Page Split)되어 디스크 단편화가 심해집니다. Auto-Increment나 UUIDv7(시간순 정렬)을 선호하는 이유입니다!',
          sqlPreview: sql,
        });
      }
    }

    const dynamicTreeNodes: BTreeNodeView[] = [
      { id: 'root', level: 'root', keys: rootKeys },
      ...dynamicLeaves.map((l, idx) => ({
        id: l.id,
        level: 'leaf' as const,
        keys: l.keys,
        nextLeafId:
          idx < dynamicLeaves.length - 1 ? dynamicLeaves[idx + 1].id : undefined,
      })),
    ];

    return {
      runId,
      config,
      treeNodes: dynamicTreeNodes,
      events,
      visitedNodeIds,
      matchedKeys: insertedActual,
      totalDiskIo,
      projected1MTableIo: 3 + splitCount,
      dirtyReadOccurred: false,
      splitCount,
      summary:
        splitCount > 0
          ? `동적 INSERT ${insertedActual.length}건 완료! 리프 페이지 분할(Node Split) ${splitCount}회 발생 → 현재 리프 ${dynamicLeaves.length}개.`
          : `동적 INSERT ${insertedActual.length}건 완료 (분할 없이 기존 페이지에 수용됨).`,
    };
  }

  // Mode 4: Transaction Dirty Read (READ UNCOMMITTED)
  if (config.mode === 'tx-dirty-read') {
    const sql = 'SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;';

    push({
      phase: 'TX',
      activeNodeId: 'leaf-0',
      ioCost: 1,
      label: 'TX-A: BEGIN → stock을 1에서 0으로 수정 (아직 COMMIT 전)',
      explanation:
        'TX-A가 쿠폰 재고를 1 → 0으로 수정했지만 결제 승인 대기 중이라 아직 COMMIT하지 않았습니다.',
      csTip:
        '트랜잭션의 원자성(Atomicity): COMMIT 전의 변경 사항은 언제든 ROLLBACK되어 없던 일이 될 수 있습니다.',
      sqlPreview: 'TX-A> UPDATE coupons SET stock = 0 WHERE id = 10;',
    });

    push({
      phase: 'ERROR',
      activeNodeId: 'leaf-0',
      ioCost: 1,
      label: 'TX-B: READ UNCOMMITTED로 미커밋 값(stock=0) 읽음 → 품절 오판!',
      explanation:
        '격리 수준이 READ UNCOMMITTED여서 TX-B가 TX-A의 커밋되지 않은 stock=0을 그대로 읽어 사용자에게 "품절"이라고 응답해 버렸습니다.',
      csTip:
        'Dirty Read: 아직 확정되지 않은(커밋 전) 데이터를 다른 트랜잭션이 읽어 잘못된 결정을 내리는 이상 현상입니다.',
      sqlPreview: 'TX-B> SELECT stock FROM coupons WHERE id = 10; -- returns 0!',
    });

    push({
      phase: 'ERROR',
      activeNodeId: 'leaf-0',
      ioCost: 1,
      label: 'TX-A: 결제 실패로 ROLLBACK! 실제 재고는 1로 복구됨',
      explanation:
        'TX-A가 롤백되어 실제 DB 재고는 1개로 돌아왔지만, TX-B를 본 사용자는 이미 "품절" 화면을 보고 떠나버렸습니다.',
      csTip:
        '대부분의 RDBMS(PostgreSQL, Oracle, MySQL InnoDB)는 Dirty Read를 막기 위해 최소 READ COMMITTED 이상을 기본 격리 수준으로 사용합니다.',
      sqlPreview: sql,
    });

    return {
      runId,
      config,
      treeNodes: COUPON_BTREE_NODES,
      events,
      visitedNodeIds,
      matchedKeys: [10],
      totalDiskIo,
      projected1MTableIo: 3,
      dirtyReadOccurred: true,
      splitCount: 0,
      summary:
        'Dirty Read 발생! TX-B가 커밋되지 않은 TX-A의 변경(stock=0)을 읽고 품절로 오판한 뒤 TX-A가 ROLLBACK되었습니다.',
    };
  }

  // Mode 5: MVCC Snapshot Protection (READ COMMITTED)
  const sql = 'SET TRANSACTION ISOLATION LEVEL READ COMMITTED; -- MVCC';

  push({
    phase: 'TX',
    activeNodeId: 'leaf-0',
    ioCost: 1,
    label: 'TX-A: BEGIN → stock=0 수정 (이전 값 stock=1을 Undo Log에 보관)',
    explanation:
      'TX-A가 재고를 0으로 수정하면서, MVCC 엔진이 이전 커밋 버전(stock=1)을 Undo Log 스냅샷으로 보존합니다.',
    csTip:
      'MVCC(Multi-Version Concurrency Control): 데이터의 여러 버전을 유지해 읽기(SELECT)가 쓰기(UPDATE)를 락으로 막지 않고도 격리를 보장합니다.',
    sqlPreview: 'TX-A> UPDATE coupons SET stock = 0 WHERE id = 10;',
  });

  push({
    phase: 'OK',
    activeNodeId: 'leaf-0',
    ioCost: 1,
    label: 'TX-B: Undo Log 스냅샷에서 커밋된 stock=1 안전 조회 (Dirty Read 차단)',
    explanation:
      'TX-A가 아직 커밋하지 않았으므로, TX-B는 미커밋 값(0) 대신 Undo Log의 마지막 확정 스냅샷(stock=1)을 읽어 정확히 응답합니다.',
    csTip:
      'MVCC 덕분에 읽기 요청은 쓰기 락을 기다리지 않고(Non-blocking Read) 일관된 스냅샷을 조회할 수 있습니다.',
    sqlPreview: 'TX-B> SELECT stock FROM coupons WHERE id = 10; -- returns 1 (MVCC)',
  });

  push({
    phase: 'OK',
    activeNodeId: 'leaf-0',
    ioCost: 0,
    label: 'TX-A: ROLLBACK 발생해도 TX-B의 조회 결과는 100% 정합성 유지',
    explanation:
      'TX-A가 롤백되어도 TX-B는 처음부터 커밋된 데이터만 보았기 때문에 서비스 정합성이 깨지지 않습니다.',
    csTip:
      '면접 단골 질문: READ COMMITTED는 Dirty Read를 막고, REPEATABLE READ는 Non-Repeatable Read까지, SERIALIZABLE은 Phantom Read까지 차단합니다.',
    sqlPreview: sql,
  });

  return {
    runId,
    config,
    treeNodes: COUPON_BTREE_NODES,
    events,
    visitedNodeIds,
    matchedKeys: [10],
    totalDiskIo,
    projected1MTableIo: 3,
    dirtyReadOccurred: false,
    splitCount: 0,
    summary:
      'MVCC(READ COMMITTED) 방어 성공! TX-B가 Undo Log 스냅샷(stock=1)을 읽어 Dirty Read를 완벽히 차단했습니다.',
  };
}
