import type {
  CircuitState,
  InfraSimConfig,
  InfraSimResult,
  InfraStepEvent,
} from '../types/infra';

export const DEFAULT_INFRA_CONFIG: InfraSimConfig = {
  mode: 'rate-limiter',
  bucketCapacity: 4,
  burstRequests: 10,
  failureThreshold: 3,
};

export function runInfraSimulation(
  config: InfraSimConfig,
  runId: number
): InfraSimResult {
  const events: InfraStepEvent[] = [];
  let allowedCount = 0;
  let rateLimitedCount = 0;
  let fastFailedCount = 0;
  let timeoutCount = 0;
  let peakInstances = 2;
  let circuitOpened = false;
  let circuitRecovered = false;
  let totalLatency = 0;

  const push = (draft: Omit<InfraStepEvent, 'id' | 'index' | 'step'>) => {
    totalLatency += draft.latencyMs;
    events.push({
      id: `infra-${runId}-ev-${events.length}`,
      index: events.length,
      step: events.length + 1,
      ...draft,
    });
  };

  // Mode 1: Token Bucket Rate Limiter
  if (config.mode === 'rate-limiter') {
    let tokens = config.bucketCapacity;

    for (let i = 0; i < config.burstRequests; i += 1) {
      // Refill 1 token every 3 requests to simulate steady refill rate
      const refilled = i > 0 && i % 3 === 0;
      if (refilled) {
        tokens = Math.min(config.bucketCapacity, tokens + 1);
      }

      if (tokens > 0) {
        tokens -= 1;
        allowedCount += 1;
        push({
          phase: 'OK',
          badge: '200 OK',
          latencyMs: 18,
          tokensLeft: tokens,
          label: `REQ #${i + 1}: 토큰 소비 → 정상 통과 (남은 토큰 ${tokens}/${config.bucketCapacity})`,
          explanation: refilled
            ? `일정 시간 경과로 토큰 1개가 충전되었고, REQ #${i + 1}이 토큰 1개를 소비해 백엔드로 안전하게 통과했습니다.`
            : `버킷에 남은 토큰을 1개 소비하고 요청을 백엔드 서버로 전달했습니다.`,
          csTip:
            'Token Bucket 알고리즘은 평상시 일정 속도를 유지하면서도 버킷 크기만큼의 순간 트래픽(Burst)은 유연하게 허용합니다.',
        });
      } else {
        rateLimitedCount += 1;
        push({
          phase: 'LIMIT',
          badge: '429',
          latencyMs: 2,
          tokensLeft: 0,
          label: `REQ #${i + 1}: 토큰 소진 → 429 Too Many Requests 즉시 차단`,
          explanation: `버킷이 비어 있어 REQ #${i + 1}을 API 게이트웨이 입구에서 2ms 만에 429로 차단했습니다. 내부 DB와 앱 서버를 보호했습니다.`,
          csTip:
            '실무에서는 429 응답에 Retry-After 헤더를 함께 내려 클라이언트가 무작정 재시도하지 않도록 유도합니다.',
        });
      }
    }

    const avgLatencyMs = Math.round(totalLatency / Math.max(1, events.length));
    return {
      runId,
      config,
      events,
      allowedCount,
      rateLimitedCount,
      fastFailedCount,
      timeoutCount,
      peakInstances: 2,
      circuitOpened: false,
      circuitRecovered: false,
      avgLatencyMs,
      summary: `Token Bucket 완료: 총 ${config.burstRequests}건 중 ${allowedCount}건 허용, ${rateLimitedCount}건은 429로 입구 차단해 백엔드를 보호했습니다.`,
    };
  }

  // Mode 2: Cascading Failure (No Circuit Breaker)
  if (config.mode === 'no-circuit-breaker') {
    const reqs = 7;
    for (let i = 0; i < reqs; i += 1) {
      timeoutCount += 1;
      push({
        phase: 'FAIL',
        badge: '504 TIMEOUT',
        latencyMs: 3000,
        circuitState: 'CLOSED',
        label: `REQ #${i + 1}: 죽은 외부 결제 API 응답 대기 → 3,000ms 타임아웃`,
        explanation: `Circuit Breaker가 없어 매 요청마다 응답 없는 외부 API를 3초씩 기다립니다. 워커 스레드가 모두 묶여 전체 서비스가 마비됩니다.`,
        csTip:
          '연쇄 장애(Cascading Failure): 외부 의존성 하나가 느려졌을 뿐인데, 스레드 풀 고갈로 인해 무관한 API까지 같이 죽는 실무 최악의 장애 패턴입니다.',
      });
    }

    return {
      runId,
      config,
      events,
      allowedCount: 0,
      rateLimitedCount: 0,
      fastFailedCount: 0,
      timeoutCount,
      peakInstances: 2,
      circuitOpened: false,
      circuitRecovered: false,
      avgLatencyMs: 3000,
      summary: `연쇄 장애 발생! Circuit Breaker 없이 ${reqs}개 요청이 모두 3,000ms 타임아웃을 기다리며 스레드 풀이 고갈되었습니다.`,
    };
  }

  // Mode 3: Circuit Breaker State Machine (CLOSED -> OPEN -> HALF-OPEN -> CLOSED)
  if (config.mode === 'circuit-breaker') {
    let state: CircuitState = 'CLOSED';
    let consecutiveFailures = 0;
    const threshold = config.failureThreshold;

    // 1) Initial failures while CLOSED until threshold reached
    for (let i = 0; i < threshold; i += 1) {
      consecutiveFailures += 1;
      timeoutCount += 1;
      const tripsNow = consecutiveFailures >= threshold;
      if (tripsNow) {
        state = 'OPEN';
        circuitOpened = true;
      }

      push({
        phase: tripsNow ? 'OPEN' : 'FAIL',
        badge: tripsNow ? 'TRIP → OPEN' : 'FAIL',
        latencyMs: 1200,
        circuitState: state,
        label: tripsNow
          ? `REQ #${i + 1}: 연속 실패 ${consecutiveFailures}회 도달 → 회로 OPEN(차단)!`
          : `REQ #${i + 1}: 외부 API 실패 (${consecutiveFailures}/${threshold})`,
        explanation: tripsNow
          ? `연속 실패 임계치(${threshold}회)에 도달해 Circuit Breaker가 회로를 OPEN 상태로 전환합니다.`
          : `아직 CLOSED 상태라 외부 API를 호출했고 실패 카운트가 ${consecutiveFailures}로 올라갔습니다.`,
        csTip:
          '전기 차단기(두꺼비집)처럼 장애가 감지되면 회로를 끊어(OPEN) 내부 스레드와 자원을 보호합니다.',
      });
    }

    // 2) Fast-fail requests while OPEN
    for (let j = 0; j < 3; j += 1) {
      fastFailedCount += 1;
      push({
        phase: 'OPEN',
        badge: 'FAST FAIL',
        latencyMs: 5,
        circuitState: 'OPEN',
        label: `REQ #${threshold + j + 1}: 회로 OPEN 상태 → 외부 호출 생략 (5ms Fallback)`,
        explanation: `외부 서버를 기다리지 않고 5ms 만에 즉시 안내 응답(Fallback)을 돌려 스레드 풀 고갈을 막습니다.`,
        csTip:
          'Fast Fail(빠른 실패): 3초 기다리다 실패하는 것보다 5ms 만에 대체 응답을 주는 것이 시스템 전체 생존에 훨씬 유리합니다.',
      });
    }

    // 3) Cooldown elapsed -> HALF-OPEN probe succeeds -> CLOSED
    state = 'HALF-OPEN';
    allowedCount += 1;
    push({
      phase: 'SCALE',
      badge: 'HALF-OPEN',
      latencyMs: 42,
      circuitState: state,
      label: '쿨다운 종료 → HALF-OPEN 시험 요청 1건 전송 (200 OK)',
      explanation:
        '일정 쿨다운 시간이 지나 HALF-OPEN 상태로 전환하고, 시험 요청(Probe) 1건만 보내 외부 API 복구 여부를 확인했습니다.',
      csTip:
        'HALF-OPEN에서 시험 요청이 성공하면 CLOSED로 복구하고, 실패하면 즉시 다시 OPEN으로 돌아갑니다.',
    });

    state = 'CLOSED';
    circuitRecovered = true;
    allowedCount += 1;
    push({
      phase: 'OK',
      badge: 'CLOSED 복구',
      latencyMs: 22,
      circuitState: state,
      label: '외부 API 정상 복구 확인 → 회로 CLOSED 전환 (정상 서비스)',
      explanation:
        '시험 요청 성공으로 회로가 CLOSED 상태로 자동 복구되어 모든 트래픽이 정상 처리됩니다.',
      csTip:
        '사람이 새벽에 수동으로 재시작하지 않아도 시스템이 스스로 장애를 격리하고 복구하는 Self-Healing 아키텍처의 핵심입니다.',
    });

    const avgLatencyMs = Math.round(totalLatency / Math.max(1, events.length));
    return {
      runId,
      config,
      events,
      allowedCount,
      rateLimitedCount: 0,
      fastFailedCount,
      timeoutCount,
      peakInstances: 2,
      circuitOpened,
      circuitRecovered,
      avgLatencyMs,
      summary: `Circuit Breaker 성공! ${threshold}회 실패 후 OPEN 차단(${fastFailedCount}건 5ms Fast Fail) → HALF-OPEN 검증 → CLOSED 자동 복구 완료.`,
    };
  }

  // Mode 4: Horizontal Autoscaling (HPA)
  const trafficStages = [
    { rps: 120, instances: 2, cpu: 38, latency: 24, action: '평시 트래픽 안정 운영' },
    { rps: 380, instances: 2, cpu: 88, latency: 210, action: '트래픽 3배 급증! CPU 88% (임계치 70% 초과)' },
    { rps: 420, instances: 4, cpu: 54, latency: 42, action: 'HPA Scale-out (2 → 4대) · 지연시간 안정화' },
    { rps: 620, instances: 6, cpu: 58, latency: 46, action: '피크 트래픽 620 RPS → 추가 Scale-out (4 → 6대)' },
    { rps: 150, instances: 2, cpu: 34, latency: 22, action: '트래픽 감소 → 쿨다운 후 Scale-in (6 → 2대 · 비용 절감)' },
  ];

  for (const st of trafficStages) {
    peakInstances = Math.max(peakInstances, st.instances);
    allowedCount += 1;
    const isOverload = st.cpu >= 80;
    const isScale = st.instances > 2;

    push({
      phase: isOverload ? 'FAIL' : isScale ? 'SCALE' : 'OK',
      badge: `${st.instances}대 · CPU ${st.cpu}%`,
      latencyMs: st.latency,
      instances: st.instances,
      cpuPct: st.cpu,
      label: `${st.rps} RPS · ${st.action}`,
      explanation: isOverload
        ? `갑작스러운 이벤트 트래픽(${st.rps} RPS)으로 2대 서버의 CPU가 ${st.cpu}%까지 치솟고 응답 지연이 ${st.latency}ms로 나빠졌습니다.`
        : isScale
          ? `오토스케일러(HPA)가 서버를 ${st.instances}대로 늘려 CPU를 ${st.cpu}%, 응답시간을 ${st.latency}ms로 안정화했습니다.`
          : `트래픽(${st.rps} RPS)에 맞춰 최소 인스턴스(${st.instances}대)로 안정적이면서 비용 효율적으로 운영합니다.`,
      csTip:
        'Kubernetes HPA(Horizontal Pod Autoscaler)는 CPU/메모리/RPS 지표로 파드 수를 자동 조절하며, 급격한 깜빡임(Thrashing)을 막기 위해 Scale-in에는 쿨다운 시간을 둡니다.',
    });
  }

  const avgLatencyMs = Math.round(totalLatency / Math.max(1, events.length));
  return {
    runId,
    config,
    events,
    allowedCount,
    rateLimitedCount: 0,
    fastFailedCount: 0,
    timeoutCount: 0,
    peakInstances,
    circuitOpened: false,
    circuitRecovered: false,
    avgLatencyMs,
    summary: `오토스케일링 완료! 트래픽 피크 시 서버를 2대 → 최대 ${peakInstances}대로 자동 확장해 지연을 방어한 뒤 2대로 축소했습니다.`,
  };
}
