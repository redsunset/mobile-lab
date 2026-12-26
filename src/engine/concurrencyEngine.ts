import type {
  ConcurrencySimConfig,
  ConcurrencySimResult,
  ThreadActionType,
  ThreadStepEvent,
} from '../types/concurrency';

export const DEFAULT_CONCURRENCY_CONFIG: ConcurrencySimConfig = {
  initialStock: 2,
  threadCount: 4,
  lockMode: 'none',
  semaphorePermits: 2,
};

interface StepDraft {
  tick: number;
  threadId: string;
  action: ThreadActionType;
  shortLabel: string;
  label: string;
  stockBefore: number;
  stockAfter: number;
  issuedAfter: number;
  lockSnapshot: string;
  explanation: string;
  csTip: string;
}

export function runConcurrencySimulation(
  config: ConcurrencySimConfig,
  runId: number
): ConcurrencySimResult {
  const threadIds = Array.from(
    { length: config.threadCount },
    (_, i) => `T${i + 1}`
  );
  const events: ThreadStepEvent[] = [];

  let sharedStock = config.initialStock;
  let issuedCount = 0;
  let rejectedCount = 0;
  let waitEventsCount = 0;
  let deadlocked = false;

  const push = (draft: StepDraft) => {
    if (draft.action === 'LOCK_WAIT') waitEventsCount += 1;
    events.push({
      id: `conc-${runId}-ev-${events.length}`,
      index: events.length,
      ...draft,
    });
  };

  // Mode 1: No Lock (Classic Race Condition / Lost Update / Overselling)
  if (config.lockMode === 'none') {
    const localReads = new Map<string, number>();

    // Tick 1: All threads read sharedStock concurrently before anyone writes
    for (const tid of threadIds) {
      localReads.set(tid, sharedStock);
      push({
        tick: 1,
        threadId: tid,
        action: 'READ',
        shortLabel: `READ (${sharedStock})`,
        label: `${tid}: 공유 재고 읽기 → ${sharedStock}`,
        stockBefore: sharedStock,
        stockAfter: sharedStock,
        issuedAfter: issuedCount,
        lockSnapshot: '락 없음 (비보호)',
        explanation: `${tid}가 락 없이 공유 변수 stock을 읽었습니다. 현재 값 ${sharedStock}을 보고 "재고가 남아있다"고 판단합니다.`,
        csTip:
          'READ → CHECK → WRITE 연산은 원자적(Atomic)이지 않기 때문에, 여러 스레드가 동시에 같은 값을 읽는 순간 Race Condition이 시작됩니다.',
      });
    }

    // Tick 2: Each thread writes based on its stale local read
    for (const tid of threadIds) {
      const readVal = localReads.get(tid) ?? 0;
      const before = sharedStock;
      if (readVal > 0) {
        sharedStock = readVal - 1;
        issuedCount += 1;
        push({
          tick: 2,
          threadId: tid,
          action: 'WRITE',
          shortLabel: `WRITE (${sharedStock})`,
          label: `${tid}: 쿠폰 발급 & stock=${sharedStock} 덮어쓰기`,
          stockBefore: before,
          stockAfter: sharedStock,
          issuedAfter: issuedCount,
          lockSnapshot: '락 없음 (Lost Update 발생)',
          explanation: `${tid}가 아까 읽은 값(${readVal})에서 1을 뺀 ${sharedStock}을 메모리에 덮어썼습니다. 다른 스레드의 차감이 사라졌습니다(Lost Update).`,
          csTip:
            '실제 선착순 이벤트에서 재고가 2개인데 4명에게 쿠폰이 발급되는 전형적인 동시성 버그입니다.',
        });
      } else {
        rejectedCount += 1;
        push({
          tick: 2,
          threadId: tid,
          action: 'REJECTED',
          shortLabel: 'SOLD OUT',
          label: `${tid}: 재고 부족으로 거절 (409)`,
          stockBefore: before,
          stockAfter: sharedStock,
          issuedAfter: issuedCount,
          lockSnapshot: '락 없음',
          explanation: `${tid}가 읽은 재고가 0이어서 발급이 거절되었습니다.`,
          csTip: '재고가 0일 때는 충돌이 일어나지 않지만, 1 이상이면 동시 접근 시 초과 발급이 발생합니다.',
        });
      }
    }

    const oversoldCount = Math.max(0, issuedCount - config.initialStock);
    return {
      runId,
      config,
      threadIds,
      events,
      finalStock: sharedStock,
      issuedCount,
      oversoldCount,
      rejectedCount,
      waitEventsCount,
      deadlocked: false,
      totalTicks: 2,
      summary:
        oversoldCount > 0
          ? `Race Condition 발생! 초기 재고 ${config.initialStock}개인데 ${issuedCount}개가 발급되어 ${oversoldCount}개 초과 발급되었습니다.`
          : `초기 재고 ${config.initialStock}개 중 ${issuedCount}개 발급 완료 (동시 스레드 수가 재고 이하여서 초과 발급은 피했지만 여전히 안전하지 않습니다).`,
    };
  }

  // Mode 2: Mutex (Strict Mutual Exclusion)
  if (config.lockMode === 'mutex') {
    let tick = 1;
    for (let i = 0; i < threadIds.length; i += 1) {
      const tid = threadIds[i];

      if (i > 0) {
        push({
          tick,
          threadId: tid,
          action: 'LOCK_WAIT',
          shortLabel: 'WAIT Mutex',
          label: `${tid}: Mutex 대기 (이전 스레드 점유 중)`,
          stockBefore: sharedStock,
          stockAfter: sharedStock,
          issuedAfter: issuedCount,
          lockSnapshot: `Mutex 소유: ${threadIds[i - 1]}`,
          explanation: `${tid}가 임계 구역(Critical Section)에 들어가려 하지만, 앞선 스레드가 Mutex를 쥐고 있어 대기(Blocked)합니다.`,
          csTip:
            'Mutex는 데이터 정합성을 100% 보장하지만, 동시 요청이 많을수록 대기열이 길어져 처리량(Throughput)이 줄어드는 트레이드오프가 있습니다.',
        });
      }

      push({
        tick,
        threadId: tid,
        action: 'LOCK_ACQUIRE',
        shortLabel: 'LOCK',
        label: `${tid}: Mutex 획득`,
        stockBefore: sharedStock,
        stockAfter: sharedStock,
        issuedAfter: issuedCount,
        lockSnapshot: `Mutex 소유: ${tid}`,
        explanation: `${tid}가 단독으로 Mutex를 획득해 임계 구역에 진입했습니다.`,
        csTip: '상호 배제(Mutual Exclusion): 임계 구역에는 한 시점에 오직 하나의 스레드만 진입할 수 있습니다.',
      });

      const before = sharedStock;
      if (sharedStock > 0) {
        sharedStock -= 1;
        issuedCount += 1;
        push({
          tick: tick + 1,
          threadId: tid,
          action: 'SUCCESS',
          shortLabel: `발급 (남음 ${sharedStock})`,
          label: `${tid}: 재고 확인(${before}) → 차감(${sharedStock}) & 쿠폰 발급`,
          stockBefore: before,
          stockAfter: sharedStock,
          issuedAfter: issuedCount,
          lockSnapshot: `Mutex 소유: ${tid}`,
          explanation: `${tid}가 안전하게 최신 재고(${before})를 읽고 ${sharedStock}으로 차감한 뒤 쿠폰을 발급했습니다.`,
          csTip: 'READ-CHECK-WRITE 전체가 락 안에 묶여 있어 다른 스레드가 중간에 끼어들 수 없습니다.',
        });
      } else {
        rejectedCount += 1;
        push({
          tick: tick + 1,
          threadId: tid,
          action: 'REJECTED',
          shortLabel: '409 품절',
          label: `${tid}: 재고 0 확인 → 409 Conflict (품절)`,
          stockBefore: before,
          stockAfter: sharedStock,
          issuedAfter: issuedCount,
          lockSnapshot: `Mutex 소유: ${tid}`,
          explanation: `${tid}가 최신 재고(0)를 확인하고 초과 발급 없이 정확히 품절 응답을 반환했습니다.`,
          csTip: '실무에서는 DB의 SELECT ... FOR UPDATE(비관적 락)나 Redis 분산 락으로 같은 효과를 구현합니다.',
        });
      }

      push({
        tick: tick + 2,
        threadId: tid,
        action: 'LOCK_RELEASE',
        shortLabel: 'UNLOCK',
        label: `${tid}: Mutex 해제`,
        stockBefore: sharedStock,
        stockAfter: sharedStock,
        issuedAfter: issuedCount,
        lockSnapshot: 'Mutex: 비어 있음',
        explanation: `${tid}가 작업을 마치고 Mutex를 반납해 다음 대기 스레드가 깨어날 수 있게 합니다.`,
        csTip: '예외가 발생해도 finally 블록에서 반드시 락을 해제해야 영구 대기(Starvation)를 막을 수 있습니다.',
      });

      tick += 2;
    }

    return {
      runId,
      config,
      threadIds,
      events,
      finalStock: sharedStock,
      issuedCount,
      oversoldCount: 0,
      rejectedCount,
      waitEventsCount,
      deadlocked: false,
      totalTicks: tick,
      summary: `Mutex 보호 성공! 재고 ${config.initialStock}개 중 정확히 ${issuedCount}개만 발급되고 ${rejectedCount}건은 안전하게 품절 처리되었습니다 (초과 발급 0건).`,
    };
  }

  // Mode 3: Counting Semaphore (Permits = 2 -> Demonstrates why K>1 permits don't prevent shared-state race!)
  if (config.lockMode === 'semaphore') {
    const permits = Math.max(2, config.semaphorePermits);
    let tick = 1;

    for (let batchStart = 0; batchStart < threadIds.length; batchStart += permits) {
      const batch = threadIds.slice(batchStart, batchStart + permits);
      const waiting = threadIds.slice(batchStart + permits);

      for (const w of waiting) {
        push({
          tick,
          threadId: w,
          action: 'LOCK_WAIT',
          shortLabel: `WAIT (0/${permits})`,
          label: `${w}: 세마포어 슬롯 소진 → 대기`,
          stockBefore: sharedStock,
          stockAfter: sharedStock,
          issuedAfter: issuedCount,
          lockSnapshot: `Semaphore(${permits}): ${batch.join(', ')} 점유`,
          explanation: `세마포어 허용치(${permits}개)가 가득 차 ${w}가 슬롯이 날 때까지 대기합니다.`,
          csTip:
            'Counting Semaphore는 DB 커넥션 풀처럼 "동시 접근 수 제한"에 탁월하지만, permits > 1이면 안으로 들어온 스레드끼리는 여전히 경쟁합니다.',
        });
      }

      const batchRead = sharedStock;
      for (const tid of batch) {
        push({
          tick,
          threadId: tid,
          action: 'READ',
          shortLabel: `입장·READ(${batchRead})`,
          label: `${tid}: 세마포어 획득 & 재고 읽기(${batchRead})`,
          stockBefore: sharedStock,
          stockAfter: sharedStock,
          issuedAfter: issuedCount,
          lockSnapshot: `Semaphore(${permits}): ${batch.join(', ')} 동시 실행`,
          explanation: `${tid}가 세마포어 슬롯을 얻어 동시 진입했고, 공유 재고 ${batchRead}을 읽었습니다.`,
          csTip: '세마포어 permits=1인 경우(Binary Semaphore)에만 Mutex와 유사한 상호 배제가 성립합니다.',
        });
      }

      for (const tid of batch) {
        const before = sharedStock;
        if (batchRead > 0) {
          sharedStock = batchRead - 1;
          issuedCount += 1;
          push({
            tick: tick + 1,
            threadId: tid,
            action: 'WRITE',
            shortLabel: `WRITE(${sharedStock})`,
            label: `${tid}: 쿠폰 발급 & stock=${sharedStock} 기록`,
            stockBefore: before,
            stockAfter: sharedStock,
            issuedAfter: issuedCount,
            lockSnapshot: `Semaphore(${permits}): ${batch.join(', ')} 해제`,
            explanation: `같은 배치(${batch.join(', ')})로 들어온 스레드들이 같은 값(${batchRead})을 읽고 차감해 Lost Update가 발생했습니다.`,
            csTip: '면접 단골 질문: "Mutex와 Semaphore의 차이" — Mutex는 소유권이 있는 1인용 자물쇠, Semaphore는 N개 슬롯의 출입 통제기입니다.',
          });
        } else {
          rejectedCount += 1;
          push({
            tick: tick + 1,
            threadId: tid,
            action: 'REJECTED',
            shortLabel: '409 품절',
            label: `${tid}: 재고 0 확인 → 품절`,
            stockBefore: before,
            stockAfter: sharedStock,
            issuedAfter: issuedCount,
            lockSnapshot: `Semaphore(${permits}): 해제`,
            explanation: `${tid}가 재고가 0임을 확인하고 품절을 반환했습니다.`,
            csTip: '공유 변수 보호에는 Mutex(또는 Binary Semaphore)를, 동시 요청 수 제한에는 Counting Semaphore를 써야 합니다.',
          });
        }
      }

      tick += 2;
    }

    const oversoldCount = Math.max(0, issuedCount - config.initialStock);
    return {
      runId,
      config,
      threadIds,
      events,
      finalStock: sharedStock,
      issuedCount,
      oversoldCount,
      rejectedCount,
      waitEventsCount,
      deadlocked: false,
      totalTicks: tick,
      summary:
        oversoldCount > 0
          ? `Semaphore(${permits})는 동시 진입 수는 제한했지만, 동시 입장한 ${permits}개 스레드 간 충돌로 ${oversoldCount}개 초과 발급되었습니다.`
          : `Semaphore(${permits})로 동시 접근을 제어하며 ${issuedCount}개 발급을 완료했습니다.`,
    };
  }

  // Mode 4: Deadlock Bug (Circular Wait: T1 grabs A -> waits B, T2 grabs B -> waits A)
  if (config.lockMode === 'deadlock-bug') {
    const t1 = threadIds[0];
    const t2 = threadIds[1] ?? 'T2';
    deadlocked = true;

    push({
      tick: 1,
      threadId: t1,
      action: 'LOCK_ACQUIRE',
      shortLabel: 'LOCK A',
      label: `${t1}: Lock A(쿠폰 재고 락) 획득`,
      stockBefore: sharedStock,
      stockAfter: sharedStock,
      issuedAfter: 0,
      lockSnapshot: `Lock A: ${t1} | Lock B: 비어 있음`,
      explanation: `${t1}이 쿠폰 재고를 차감하기 위해 먼저 Lock A를 잡았습니다.`,
      csTip: '실무에서 "재고 테이블"과 "유저 지갑 테이블" 두 리소스를 동시에 갱신할 때 흔히 2개의 락이 등장합니다.',
    });

    push({
      tick: 1,
      threadId: t2,
      action: 'LOCK_ACQUIRE',
      shortLabel: 'LOCK B',
      label: `${t2}: Lock B(유저 지갑 락) 획득`,
      stockBefore: sharedStock,
      stockAfter: sharedStock,
      issuedAfter: 0,
      lockSnapshot: `Lock A: ${t1} | Lock B: ${t2}`,
      explanation: `같은 시각 ${t2}는 반대로 유저 지갑을 먼저 수정하려고 Lock B를 잡았습니다.`,
      csTip: '서로 다른 스레드가 락을 반대 순서로 획득하기 시작하면 교착 상태(Deadlock)의 씨앗이 심어집니다.',
    });

    push({
      tick: 2,
      threadId: t1,
      action: 'LOCK_WAIT',
      shortLabel: 'WAIT B',
      label: `${t1}: Lock B 요청 → ${t2}가 점유 중이라 대기`,
      stockBefore: sharedStock,
      stockAfter: sharedStock,
      issuedAfter: 0,
      lockSnapshot: `Lock A: ${t1} (B 대기) | Lock B: ${t2}`,
      explanation: `${t1}이 Lock A를 쥔 채(Hold and Wait) Lock B가 풀리기를 기다립니다.`,
      csTip: 'Coffman의 데드락 4조건 중 점유와 대기(Hold and Wait)가 성립했습니다.',
    });

    push({
      tick: 2,
      threadId: t2,
      action: 'LOCK_WAIT',
      shortLabel: 'WAIT A',
      label: `${t2}: Lock A 요청 → ${t1}이 점유 중이라 대기`,
      stockBefore: sharedStock,
      stockAfter: sharedStock,
      issuedAfter: 0,
      lockSnapshot: `순환 대기: ${t1} → B → ${t2} → A`,
      explanation: `${t2}도 Lock B를 놓지 않은 채 Lock A를 기다립니다. 두 스레드가 서로를 영원히 기다립니다!`,
      csTip: '순환 대기(Circular Wait) 완성! 상호배제·점유대기·비선점·순환대기 4조건이 모두 충족되어 Deadlock이 발생했습니다.',
    });

    push({
      tick: 3,
      threadId: t1,
      action: 'DEADLOCK',
      shortLabel: 'DEADLOCK',
      label: '교착 상태 감지! 모든 요청 영구 정지',
      stockBefore: sharedStock,
      stockAfter: sharedStock,
      issuedAfter: 0,
      lockSnapshot: `DEADLOCK (${t1} ↔ ${t2})`,
      explanation: `외부에서 타임아웃으로 강제 종료하거나 락 획득 순서를 통일하기 전까지 서버 스레드가 영원히 멈춥니다.`,
      csTip: '해결책: 모든 스레드가 항상 Lock A → Lock B 같은 고정된 순서로 락을 획득하면 순환 대기가 원천 차단됩니다.',
    });

    return {
      runId,
      config,
      threadIds,
      events,
      finalStock: sharedStock,
      issuedCount: 0,
      oversoldCount: 0,
      rejectedCount: 0,
      waitEventsCount,
      deadlocked,
      totalTicks: 3,
      summary: `Deadlock 발생! ${t1}(A→B)과 ${t2}(B→A)가 서로의 락을 기다리며 순환 대기(Circular Wait)에 빠져 쿠폰 발급이 완전히 멈췄습니다.`,
    };
  }

  // Mode 5: Lock Ordering (Deadlock Prevention: Always acquire Lock A -> Lock B)
  let tick = 1;
  for (let i = 0; i < threadIds.length; i += 1) {
    const tid = threadIds[i];

    if (i > 0) {
      push({
        tick,
        threadId: tid,
        action: 'LOCK_WAIT',
        shortLabel: 'WAIT A',
        label: `${tid}: Lock A 대기 (규칙: 항상 A → B 순서)`,
        stockBefore: sharedStock,
        stockAfter: sharedStock,
        issuedAfter: issuedCount,
        lockSnapshot: `Lock A → B 점유: ${threadIds[i - 1]}`,
        explanation: `${tid}도 예외 없이 Lock A부터 요청합니다. Lock B를 먼저 잡지 않으므로 순환 대기가 생기지 않습니다.`,
        csTip: '락 순서 통일(Lock Ordering)은 Coffman 4조건 중 "순환 대기(Circular Wait)"를 깨뜨려 Deadlock을 원천 예방합니다.',
      });
    }

    push({
      tick,
      threadId: tid,
      action: 'LOCK_ACQUIRE',
      shortLabel: 'LOCK A→B',
      label: `${tid}: Lock A → Lock B 순서대로 획득`,
      stockBefore: sharedStock,
      stockAfter: sharedStock,
      issuedAfter: issuedCount,
      lockSnapshot: `Lock A, B 소유: ${tid}`,
      explanation: `${tid}가 Lock A와 Lock B를 정해진 순서대로 안전하게 모두 획득했습니다.`,
      csTip: '실무에서는 리소스 ID 오름차순(예: userId 작은 쪽 먼저 락)으로 락 순서를 강제하는 패턴을 자주 씁니다.',
    });

    const before = sharedStock;
    if (sharedStock > 0) {
      sharedStock -= 1;
      issuedCount += 1;
      push({
        tick: tick + 1,
        threadId: tid,
        action: 'SUCCESS',
        shortLabel: `안전 발급 (${sharedStock})`,
        label: `${tid}: 재고 차감 & 지갑 지급 완료 → A, B 해제`,
        stockBefore: before,
        stockAfter: sharedStock,
        issuedAfter: issuedCount,
        lockSnapshot: 'Lock A, B: 비어 있음',
        explanation: `${tid}가 데드락과 초과 발급 없이 쿠폰 재고 차감과 지갑 지급을 모두 완료하고 락을 해제했습니다.`,
        csTip: '데드락 예방과 상호 배제를 동시에 달성했습니다.',
      });
    } else {
      rejectedCount += 1;
      push({
        tick: tick + 1,
        threadId: tid,
        action: 'REJECTED',
        shortLabel: '409 품절',
        label: `${tid}: 재고 0 확인 → 품절 후 락 해제`,
        stockBefore: before,
        stockAfter: sharedStock,
        issuedAfter: issuedCount,
        lockSnapshot: 'Lock A, B: 비어 있음',
        explanation: `${tid}가 재고 0을 확인하고 락을 정상 반납했습니다.`,
        csTip: '모든 경로(성공/실패)에서 락을 정확히 반납해야 다음 스레드가 막히지 않습니다.',
      });
    }

    tick += 2;
  }

  return {
    runId,
    config,
    threadIds,
    events,
    finalStock: sharedStock,
    issuedCount,
    oversoldCount: 0,
    rejectedCount,
    waitEventsCount,
    deadlocked: false,
    totalTicks: tick,
    summary: `락 순서 통일(A → B)로 Deadlock 원천 차단! 재고 ${config.initialStock}개 중 정확히 ${issuedCount}개 발급 완료.`,
  };
}

function createStressRng(seed?: number): () => number {
  if (seed === undefined) return () => Math.random();
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simulates randomized CPU context-switch interleaving across N trials
 * to demonstrate why Race Conditions are non-deterministic ("Heisenbugs").
 */
export function runConcurrencyStressTest(
  config: ConcurrencySimConfig,
  trials = 20,
  seed?: number
): import('../types/concurrency').ConcurrencyStressSummary {
  const rand = createStressRng(seed);
  let safeRuns = 0;
  let oversoldRuns = 0;
  let deadlockedRuns = 0;
  let totalOversold = 0;

  for (let t = 0; t < trials; t += 1) {
    if (config.lockMode === 'mutex' || config.lockMode === 'lock-ordering') {
      safeRuns += 1;
      continue;
    }

    if (config.lockMode === 'deadlock-bug') {
      deadlockedRuns += 1;
      continue;
    }

    // Randomized interleaving of READ and WRITE steps across concurrent threads
    const maxConcurrent =
      config.lockMode === 'semaphore'
        ? Math.max(2, config.semaphorePermits)
        : config.threadCount;

    let stock = config.initialStock;
    let issued = 0;
    let remainingThreads = config.threadCount;

    while (remainingThreads > 0) {
      const batchSize = Math.min(maxConcurrent, remainingThreads);
      remainingThreads -= batchSize;

      // Each thread in the active batch has a READ and a WRITE op; interleave randomly
      const phase: number[] = Array(batchSize).fill(0); // 0=not read, 1=read done, 2=done
      const localRead: number[] = Array(batchSize).fill(0);
      let opsLeft = batchSize * 2;

      while (opsLeft > 0) {
        const candidates: number[] = [];
        for (let i = 0; i < batchSize; i += 1) {
          if (phase[i] < 2) candidates.push(i);
        }
        const pick = candidates[Math.floor(rand() * candidates.length)];

        if (phase[pick] === 0) {
          localRead[pick] = stock;
          phase[pick] = 1;
        } else {
          if (localRead[pick] > 0) {
            stock = localRead[pick] - 1;
            issued += 1;
          }
          phase[pick] = 2;
        }
        opsLeft -= 1;
      }
    }

    const oversold = Math.max(0, issued - config.initialStock);
    if (oversold > 0) {
      oversoldRuns += 1;
      totalOversold += oversold;
    } else {
      safeRuns += 1;
    }
  }

  const bugRuns = oversoldRuns + deadlockedRuns;
  const bugRatePct = Math.round((bugRuns / Math.max(1, trials)) * 100);

  let verdict = '';
  if (deadlockedRuns > 0) {
    verdict = `${trials}회 중 ${deadlockedRuns}회 교착 상태(Deadlock) 발생 — 락 순서를 통일해야 합니다.`;
  } else if (oversoldRuns > 0) {
    verdict = `${trials}회 중 ${oversoldRuns}회 초과 발급 발생 (총 +${totalOversold}개)! 운 좋게 ${safeRuns}회는 통과해 로컬 테스트에서 놓치기 쉬운 전형적인 Heisenbug입니다.`;
  } else {
    verdict = `${trials}회 연속 부하 테스트 모두 안전 통과! 초과 발급·교착 상태 0건.`;
  }

  return {
    trials,
    safeRuns,
    oversoldRuns,
    deadlockedRuns,
    totalOversold,
    bugRatePct,
    verdict,
  };
}

