import type {
  CachePolicy,
  CacheSimConfig,
  CacheSimResult,
  CacheSlotSnapshot,
  CacheStepEvent,
} from '../types/cache';

export const PRESET_SEQUENCES = {
  recency: ['CPN-A', 'CPN-B', 'CPN-C', 'CPN-A', 'CPN-D', 'CPN-A', 'CPN-B'],
  scanPollution: ['CPN-A', 'CPN-A', 'CPN-A', 'CPN-B', 'CPN-C', 'CPN-D', 'CPN-A'],
};

export const DEFAULT_CACHE_CONFIG: CacheSimConfig = {
  mode: 'eviction',
  policy: 'lru',
  capacity: 3,
  sequence: PRESET_SEQUENCES.recency,
  stampedeConcurrency: 8,
};

const CACHE_HIT_MS = 2;
const DB_MISS_MS = 45;

function chooseVictimIndex(
  slots: CacheSlotSnapshot[],
  policy: CachePolicy
): number {
  let victimIdx = 0;
  for (let i = 1; i < slots.length; i += 1) {
    const curr = slots[i];
    const best = slots[victimIdx];

    if (policy === 'fifo') {
      if (curr.insertedAt < best.insertedAt) victimIdx = i;
    } else if (policy === 'lru') {
      if (curr.lastUsedAt < best.lastUsedAt) victimIdx = i;
    } else {
      // LFU: lowest accessCount first; break ties by oldest lastUsedAt (LRU)
      if (
        curr.accessCount < best.accessCount ||
        (curr.accessCount === best.accessCount &&
          curr.lastUsedAt < best.lastUsedAt)
      ) {
        victimIdx = i;
      }
    }
  }
  return victimIdx;
}

export function runCacheSimulation(
  config: CacheSimConfig,
  runId: number
): CacheSimResult {
  const events: CacheStepEvent[] = [];

  // Mode A: Cache Stampede (TTL Expiry Thundering Herd)
  if (
    config.mode === 'stampede-bug' ||
    config.mode === 'stampede-protected'
  ) {
    const n = Math.max(4, config.stampedeConcurrency);
    const isProtected = config.mode === 'stampede-protected';
    let dbQueries = 0;
    let coalescedCount = 0;
    let totalLatency = 0;

    for (let i = 0; i < n; i += 1) {
      const reqLabel = `REQ-${i + 1}`;
      const isLeader = i === 0;

      if (!isProtected) {
        dbQueries += 1;
        // DB contention increases latency linearly as concurrent queries pile up
        const latencyMs = DB_MISS_MS + i * 18;
        totalLatency += latencyMs;

        events.push({
          id: `cache-${runId}-ev-${i}`,
          index: i,
          step: i + 1,
          key: 'CPN-HOT',
          outcome: 'DB_SPIKE',
          evictedKey: null,
          latencyMs,
          dbQueryFired: true,
          slotsAfter:
            i === n - 1
              ? [
                  {
                    key: 'CPN-HOT',
                    insertedAt: n,
                    lastUsedAt: n,
                    accessCount: 1,
                    isHot: true,
                  },
                ]
              : [],
          label: `${reqLabel}: TTL 만료 MISS → DB 직접 조회 (${latencyMs}ms)`,
          explanation: `인기 키 CPN-HOT의 TTL이 만료된 직후 ${reqLabel}이 캐시 미스를 만나 DB로 직접 쿼리를 날렸습니다. 동시 쿼리 ${dbQueries}개가 DB에 몰려 지연이 급증합니다.`,
          csTip:
            'Cache Stampede(Thundering Herd): 인기 키의 TTL이 만료되는 찰나 수백~수천 요청이 동시에 DB를 때려 DB가 다운되는 실무 대표 장애입니다.',
        });
      } else if (isLeader) {
        dbQueries += 1;
        const latencyMs = DB_MISS_MS;
        totalLatency += latencyMs;

        events.push({
          id: `cache-${runId}-ev-${i}`,
          index: i,
          step: i + 1,
          key: 'CPN-HOT',
          outcome: 'MISS',
          evictedKey: null,
          latencyMs,
          dbQueryFired: true,
          slotsAfter: [
            {
              key: 'CPN-HOT',
              insertedAt: 1,
              lastUsedAt: 1,
              accessCount: 1,
              isHot: true,
            },
          ],
          label: `${reqLabel} (리더): Singleflight 락 획득 → DB 1회 조회 후 캐시 갱신`,
          explanation: `첫 번째 요청 ${reqLabel}만 대표로 DB를 1회 조회해 CPN-HOT을 캐시에 다시 채워 넣습니다.`,
          csTip:
            'Singleflight(요청 병합 / Request Coalescing): 같은 키에 대한 동시 미스 요청 중 1개만 DB로 보내고 나머지는 그 결과를 공유합니다.',
        });
      } else {
        coalescedCount += 1;
        const latencyMs = CACHE_HIT_MS + 6;
        totalLatency += latencyMs;

        events.push({
          id: `cache-${runId}-ev-${i}`,
          index: i,
          step: i + 1,
          key: 'CPN-HOT',
          outcome: 'COALESCED',
          evictedKey: null,
          latencyMs,
          dbQueryFired: false,
          slotsAfter: [
            {
              key: 'CPN-HOT',
              insertedAt: 1,
              lastUsedAt: i + 1,
              accessCount: i + 1,
              isHot: true,
            },
          ],
          label: `${reqLabel}: 리더 결과 공유 (DB 조회 생략 · ${latencyMs}ms)`,
          explanation: `${reqLabel}은 DB를 따로 조회하지 않고 REQ-1이 가져온 캐시 결과를 그대로 공유받아 빠르게 응답합니다.`,
          csTip:
            'Singleflight 외에도 TTL에 랜덤 지터(Jitter)를 섞거나, 만료 전 백그라운드 선갱신(Early Refresh)으로 Stampede를 예방합니다.',
        });
      }
    }

    const avgLatencyMs = Math.round(totalLatency / n);
    return {
      runId,
      config,
      events,
      hits: coalescedCount,
      misses: isProtected ? 1 : n,
      evictions: 0,
      dbQueries,
      coalescedCount,
      hitRatePct: Math.round((coalescedCount / n) * 100),
      avgLatencyMs,
      summary: isProtected
        ? `Singleflight 방어 성공! 동시 요청 ${n}개 중 DB 조회는 단 1회만 발생했고 나머지 ${coalescedCount}건은 결과를 공유했습니다 (평균 ${avgLatencyMs}ms).`
        : `Cache Stampede 발생! TTL 만료 직후 동시 요청 ${n}개가 전부 DB를 직접 조회해 DB 부하가 ${n}배 폭증했습니다 (평균 ${avgLatencyMs}ms).`,
    };
  }

  // Mode B: Cache Eviction Policies (LRU / FIFO / LFU)
  const slots: CacheSlotSnapshot[] = [];
  let hits = 0;
  let misses = 0;
  let evictions = 0;
  let dbQueries = 0;
  let totalLatency = 0;

  const policyLabel = config.policy.toUpperCase();

  config.sequence.forEach((key, idx) => {
    const step = idx + 1;
    const foundIdx = slots.findIndex((s) => s.key === key);

    if (foundIdx !== -1) {
      hits += 1;
      totalLatency += CACHE_HIT_MS;
      const target = slots[foundIdx];
      slots[foundIdx] = {
        ...target,
        lastUsedAt: step,
        accessCount: target.accessCount + 1,
      };

      events.push({
        id: `cache-${runId}-ev-${idx}`,
        index: idx,
        step,
        key,
        outcome: 'HIT',
        evictedKey: null,
        latencyMs: CACHE_HIT_MS,
        dbQueryFired: false,
        slotsAfter: slots.map((s) => ({ ...s })),
        label: `${key} → CACHE HIT (${CACHE_HIT_MS}ms)`,
        explanation: `${key}가 메모리 캐시에 이미 존재합니다! DB(디스크)에 가지 않고 ${CACHE_HIT_MS}ms 만에 즉시 응답했습니다.`,
        csTip:
          config.policy === 'lru'
            ? 'LRU는 HIT가 발생할 때마다 lastUsedAt을 최신으로 갱신해 최근에 쓰인 데이터를 오래 살려둡니다.'
            : config.policy === 'lfu'
              ? 'LFU는 HIT가 발생할 때마다 accessCount를 올려 자주 쓰이는 인기 데이터를 보호합니다.'
              : 'FIFO는 HIT가 발생해도 들어온 순서(insertedAt)를 바꾸지 않아, 인기 키라도 먼저 들어왔다면 곧 쫓겨날 수 있습니다.',
      });
      return;
    }

    // Cache Miss
    misses += 1;
    dbQueries += 1;
    totalLatency += DB_MISS_MS;
    let evictedKey: string | null = null;

    if (slots.length >= config.capacity) {
      const victimIdx = chooseVictimIndex(slots, config.policy);
      evictedKey = slots[victimIdx].key;
      evictions += 1;
      slots.splice(victimIdx, 1);
    }

    slots.push({
      key,
      insertedAt: step,
      lastUsedAt: step,
      accessCount: 1,
    });

    events.push({
      id: `cache-${runId}-ev-${idx}`,
      index: idx,
      step,
      key,
      outcome: evictedKey ? 'EVICT' : 'MISS',
      evictedKey,
      latencyMs: DB_MISS_MS,
      dbQueryFired: true,
      slotsAfter: slots.map((s) => ({ ...s })),
      label: evictedKey
        ? `${key} → MISS & ${evictedKey} 교체 (${policyLabel})`
        : `${key} → CACHE MISS · DB 조회 (${DB_MISS_MS}ms)`,
      explanation: evictedKey
        ? `캐시 용량(${config.capacity}칸)이 가득 차 ${policyLabel} 정책에 따라 ${evictedKey}를 내보내고 DB에서 가져온 ${key}를 적재했습니다.`
        : `${key}가 캐시에 없어 DB에서 조회(${DB_MISS_MS}ms)한 뒤 빈 캐시 슬롯에 저장했습니다.`,
      csTip:
        config.policy === 'lru'
          ? 'LRU(Least Recently Used)는 시간적 지역성(Temporal Locality)을 활용해 실무 캐시(Redis, OS 페이지 교체)의 기본 전략으로 널리 쓰입니다.'
          : config.policy === 'lfu'
            ? 'LFU(Least Frequently Used)는 일회성 스캔 데이터가 캐시를 오염(Cache Pollution)시키는 상황에서 인기 키를 지켜내는 데 강합니다.'
            : 'FIFO(First-In First-Out)는 구현은 단순하지만, 자주 쓰이는 초기 데이터도 무조건 내보내는 벨라디의 모순(Belady Anomaly) 같은 한계가 있습니다.',
    });
  });

  const total = Math.max(1, config.sequence.length);
  const hitRatePct = Math.round((hits / total) * 100);
  const avgLatencyMs = Math.round(totalLatency / total);

  return {
    runId,
    config,
    events,
    hits,
    misses,
    evictions,
    dbQueries,
    coalescedCount: 0,
    hitRatePct,
    avgLatencyMs,
    summary: `${policyLabel} 정책 (용량 ${config.capacity}): Hit ${hits}회 / Miss ${misses}회 (히트율 ${hitRatePct}%, 평균 응답 ${avgLatencyMs}ms).`,
  };
}
