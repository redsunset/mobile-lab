import type {
  NetworkHopEvent,
  NetworkNodeId,
  NetworkSimConfig,
  NetworkSimResult,
  PacketHeaderField,
  ProtocolPhase,
} from '../types/network';

export const DEFAULT_NETWORK_CONFIG: NetworkSimConfig = {
  baseLatencyMs: 35,
  packetLossPct: 0,
  dnsCached: false,
  useTls: true,
  serverAHealthy: true,
  serverBHealthy: true,
  lbStrategy: 'round-robin',
  forceDropSyn: false,
  seed: null,
};

function createRng(seed: number | null): () => number {
  if (seed === null) {
    return () => Math.random();
  }
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface HopDraft {
  phase: ProtocolPhase;
  label: string;
  from: NetworkNodeId;
  to: NetworkNodeId;
  durationMs: number;
  dropped: boolean;
  retransmission: boolean;
  badge: string;
  explanation: string;
  csTip: string;
  headers: PacketHeaderField[];
}

export function runNetworkSimulation(
  config: NetworkSimConfig,
  requestId: number
): NetworkSimResult {
  const rand = createRng(config.seed);
  const endpoint = `${config.useTls ? 'https' : 'http'}://coupon.clicktodisk.dev/api/coupons/claim`;
  const events: NetworkHopEvent[] = [];

  let clockMs = 0;
  let droppedCount = 0;
  let retransmitCount = 0;

  let dnsMs = 0;
  let tcpMs = 0;
  let tlsMs = 0;
  let httpMs = 0;

  const pushEvent = (draft: HopDraft) => {
    const startMs = clockMs;
    const endMs = clockMs + draft.durationMs;
    clockMs = endMs;

    if (draft.dropped) droppedCount += 1;
    if (draft.retransmission) retransmitCount += 1;

    switch (draft.phase) {
      case 'DNS':
        dnsMs += draft.durationMs;
        break;
      case 'TCP':
        tcpMs += draft.durationMs;
        break;
      case 'TLS':
        tlsMs += draft.durationMs;
        break;
      case 'HTTP':
      case 'ERROR':
        httpMs += draft.durationMs;
        break;
    }

    events.push({
      id: `req-${requestId}-hop-${events.length}`,
      index: events.length,
      startMs,
      endMs,
      ...draft,
    });
  };

  const jitter = (base: number) => Math.max(1, Math.round(base * (0.92 + rand() * 0.16)));
  const shouldDrop = () => config.packetLossPct > 0 && rand() * 100 < config.packetLossPct;

  const sendWithRetry = (
    makeDraft: (attempt: number, dropped: boolean) => HopDraft,
    maxRetries = 2,
    forceDropFirstAttempt = false
  ): boolean => {
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const dropped =
        (forceDropFirstAttempt && attempt === 0) || shouldDrop();
      const draft = makeDraft(attempt, dropped);
      pushEvent(draft);

      if (!dropped) {
        return true;
      }

      if (attempt < maxRetries) {
        // Exponential backoff RTO pause reflected in the next retransmission duration
        clockMs += Math.round(120 * Math.pow(2, attempt));
      }
    }
    return false;
  };

  // 1. DNS Resolution
  if (config.dnsCached) {
    pushEvent({
      phase: 'DNS',
      label: 'DNS 캐시 히트 (로컬)',
      from: 'browser',
      to: 'browser',
      durationMs: 1,
      dropped: false,
      retransmission: false,
      badge: 'CACHE HIT',
      explanation:
        '브라우저/OS 캐시에 coupon.clicktodisk.dev의 IP(203.0.113.42)가 남아 있어 외부 DNS 질의를 건너뜁니다.',
      csTip:
        'DNS 캐시는 TTL(Time-To-Live) 동안 유지됩니다. 첫 요청보다 두 번째 요청이 빠른 핵심 이유 중 하나입니다.',
      headers: [
        { key: 'Query', value: 'coupon.clicktodisk.dev (A)' },
        { key: 'Source', value: 'Browser / OS Stub Resolver Cache' },
        { key: 'Resolved IP', value: '203.0.113.42' },
        { key: 'Remaining TTL', value: '248s' },
      ],
    });
  } else {
    const dnsOk = sendWithRetry((attempt, dropped) => ({
      phase: 'DNS',
      label: attempt === 0 ? 'DNS 질의 (UDP)' : `DNS 재질의 #${attempt}`,
      from: 'browser',
      to: 'dns',
      durationMs: jitter(config.baseLatencyMs * 0.75),
      dropped,
      retransmission: attempt > 0,
      badge: dropped ? 'DROP' : 'UDP 53',
      explanation: dropped
        ? 'UDP 기반 DNS 질의 패킷이 네트워크 중간에서 유실되었습니다. 타임아웃 후 재전송합니다.'
        : '도메인 이름(coupon.clicktodisk.dev)을 실제 IP 주소로 바꾸기 위해 DNS 리졸버에 질의합니다.',
      csTip:
        'DNS는 빠른 조회를 위해 주로 UDP 53번 포트를 사용하며, 패킷 유실 시 애플리케이션(리졸버)이 직접 재시도합니다.',
      headers: [
        { key: 'Transport', value: 'UDP (Port 53)' },
        { key: 'Question', value: 'coupon.clicktodisk.dev IN A' },
        { key: 'Flags', value: 'RD (Recursion Desired)' },
        { key: 'Attempt', value: `${attempt + 1}` },
      ],
    }));

    if (!dnsOk) {
      pushEvent({
        phase: 'ERROR',
        label: 'DNS 조회 타임아웃',
        from: 'dns',
        to: 'browser',
        durationMs: 0,
        dropped: false,
        retransmission: false,
        badge: 'ERR_NAME_NOT_RESOLVED',
        explanation:
          'DNS 응답을 받지 못해 서버 IP를 알 수 없습니다. 브라우저는 연결 시도 자체를 시작하지 못합니다.',
        csTip:
          '실무에서 DNS 장애가 나면 서버가 멀쩡해도 전체 서비스가 접속 불가 상태가 됩니다.',
        headers: [
          { key: 'Error', value: 'DNS_PROBE_FINISHED_NXDOMAIN / TIMEOUT' },
          { key: 'Dropped Packets', value: `${droppedCount}` },
        ],
      });

      return {
        requestId,
        endpoint,
        succeeded: false,
        httpStatus: null,
        targetServer: null,
        droppedCount,
        retransmitCount,
        events,
        breakdown: { dnsMs, tcpMs, tlsMs, httpMs, totalMs: clockMs },
        summary: 'DNS 패킷이 연속 유실되어 서버 IP를 찾지 못했습니다.',
      };
    }

    pushEvent({
      phase: 'DNS',
      label: 'DNS 응답 (A 레코드)',
      from: 'dns',
      to: 'browser',
      durationMs: jitter(config.baseLatencyMs * 0.75),
      dropped: false,
      retransmission: false,
      badge: '203.0.113.42',
      explanation:
        'DNS 리졸버가 로드밸런서의 공인 IP 주소(203.0.113.42)와 TTL(300초)을 반환했습니다.',
      csTip:
        'A 레코드는 IPv4, AAAA 레코드는 IPv6 주소를 매핑합니다. 응답받은 IP는 OS 캐시에 저장됩니다.',
      headers: [
        { key: 'Answer', value: 'coupon.clicktodisk.dev 300 IN A 203.0.113.42' },
        { key: 'TTL', value: '300s' },
        { key: 'Status', value: 'NOERROR' },
      ],
    });
  }

  // 2. TCP 3-Way Handshake
  const synOk = sendWithRetry((attempt, dropped) => ({
    phase: 'TCP',
    label: attempt === 0 ? 'TCP SYN' : `TCP SYN 재전송 #${attempt}`,
    from: 'browser',
    to: 'lb',
    durationMs: jitter(config.baseLatencyMs),
    dropped,
    retransmission: attempt > 0,
    badge: dropped ? 'DROP' : 'SYN',
    explanation: dropped
      ? 'TCP 연결을 시작하는 SYN 패킷이 유실되었습니다! RTO(재전송 타임아웃) 대기 후 지수 백오프로 재전송합니다.'
      : '로드밸런서와 신뢰성 있는 연결을 맺기 위해 3-Way Handshake의 첫 단계인 SYN을 보냅니다.',
    csTip:
      'TCP는 패킷 유실을 감지하면 RTO만큼 기다린 뒤 재전송하며, 연속 유실 시 대기 시간이 2배씩 늘어납니다(Exponential Backoff).',
    headers: [
      { key: 'Flags', value: 'SYN' },
      { key: 'Destination', value: `203.0.113.42:${config.useTls ? 443 : 80}` },
      { key: 'SEQ', value: '1000' },
      { key: 'MSS', value: '1460 bytes' },
    ],
  }), 2, config.forceDropSyn);

  if (!synOk) {
    pushEvent({
      phase: 'ERROR',
      label: 'TCP 연결 시간 초과',
      from: 'lb',
      to: 'browser',
      durationMs: 0,
      dropped: false,
      retransmission: false,
      badge: 'ERR_CONNECTION_TIMED_OUT',
      explanation:
        'SYN 패킷이 반복 유실되어 TCP 3-Way Handshake에 실패했습니다. HTTP 요청을 보낼 수 없습니다.',
      csTip:
        '패킷 손실률이 높아지면 HTTP 데이터를 보내기도 전에 TCP 연결 수립 단계에서 타임아웃이 발생합니다.',
      headers: [
        { key: 'Error', value: 'ETIMEDOUT' },
        { key: 'Retransmissions', value: `${retransmitCount}` },
      ],
    });

    return {
      requestId,
      endpoint,
      succeeded: false,
      httpStatus: null,
      targetServer: null,
      droppedCount,
      retransmitCount,
      events,
      breakdown: { dnsMs, tcpMs, tlsMs, httpMs, totalMs: clockMs },
      summary: 'TCP SYN 패킷이 연속 유실되어 연결 시간 초과가 발생했습니다.',
    };
  }

  const synAckOk = sendWithRetry((attempt, dropped) => ({
    phase: 'TCP',
    label: attempt === 0 ? 'TCP SYN-ACK' : `TCP SYN-ACK 재전송 #${attempt}`,
    from: 'lb',
    to: 'browser',
    durationMs: jitter(config.baseLatencyMs),
    dropped,
    retransmission: attempt > 0,
    badge: dropped ? 'DROP' : 'SYN-ACK',
    explanation: dropped
      ? '로드밸런서가 보낸 SYN-ACK 응답이 중간에 유실되어 재전송됩니다.'
      : '로드밸런서가 연결 요청을 수락(ACK=1001)하고 자신의 초기 시퀀스 번호(SEQ=5000)를 돌려줍니다.',
    csTip:
      '서버는 SYN을 받으면 SYN Queue에 연결 정보를 반쯤 열어둔 상태(SYN_RECEIVED)로 보관합니다. 이를 악용한 공격이 SYN Flooding입니다.',
    headers: [
      { key: 'Flags', value: 'SYN, ACK' },
      { key: 'SEQ', value: '5000' },
      { key: 'ACK', value: '1001' },
      { key: 'Window Size', value: '65535' },
    ],
  }));

  if (!synAckOk) {
    pushEvent({
      phase: 'ERROR',
      label: 'TCP Handshake 실패',
      from: 'lb',
      to: 'browser',
      durationMs: 0,
      dropped: false,
      retransmission: false,
      badge: 'ERR_CONNECTION_TIMED_OUT',
      explanation: 'SYN-ACK가 끝내 브라우저에 도달하지 못해 연결이 수립되지 않았습니다.',
      csTip: '방화벽 드롭이나 높은 네트워크 손실률은 이런 비대칭 연결 실패를 유발합니다.',
      headers: [{ key: 'Error', value: 'HANDSHAKE_TIMEOUT' }],
    });

    return {
      requestId,
      endpoint,
      succeeded: false,
      httpStatus: null,
      targetServer: null,
      droppedCount,
      retransmitCount,
      events,
      breakdown: { dnsMs, tcpMs, tlsMs, httpMs, totalMs: clockMs },
      summary: 'SYN-ACK 패킷 유실로 TCP 연결이 수립되지 않았습니다.',
    };
  }

  pushEvent({
    phase: 'TCP',
    label: 'TCP ACK (연결 수립)',
    from: 'browser',
    to: 'lb',
    durationMs: jitter(config.baseLatencyMs * 0.5),
    dropped: false,
    retransmission: false,
    badge: 'ESTABLISHED',
    explanation:
      '브라우저가 최종 ACK(5001)를 보내면서 양방향 TCP 소켓 연결이 수립(ESTABLISHED)되었습니다.',
    csTip:
      'TCP 3-Way Handshake는 최소 1 RTT(왕복 지연시간)가 필요합니다. HTTP/1.1 Keep-Alive가 연결을 재사용하는 이유입니다.',
    headers: [
      { key: 'Flags', value: 'ACK' },
      { key: 'SEQ', value: '1001' },
      { key: 'ACK', value: '5001' },
      { key: 'State', value: 'ESTABLISHED' },
    ],
  });

  // 3. Optional TLS 1.3 Handshake
  if (config.useTls) {
    pushEvent({
      phase: 'TLS',
      label: 'TLS 1.3 ClientHello',
      from: 'browser',
      to: 'lb',
      durationMs: jitter(config.baseLatencyMs),
      dropped: false,
      retransmission: false,
      badge: 'TLS 1.3',
      explanation:
        'HTTPS 암호화 통신을 위해 지원 암호화 방식과 키 교환 파라미터(X25519)를 로드밸런서에 보냅니다.',
      csTip:
        'TLS 1.3은 ClientHello에 키 교환 재료(KeyShare)를 미리 담아 보내므로, TLS 1.2(2-RTT)보다 1-RTT 빠릅니다.',
      headers: [
        { key: 'Protocol', value: 'TLSv1.3' },
        { key: 'SNI', value: 'coupon.clicktodisk.dev' },
        { key: 'KeyShare', value: 'X25519' },
        { key: 'ALPN', value: 'h2, http/1.1' },
      ],
    });

    pushEvent({
      phase: 'TLS',
      label: 'TLS ServerHello + 인증서',
      from: 'lb',
      to: 'browser',
      durationMs: jitter(config.baseLatencyMs),
      dropped: false,
      retransmission: false,
      badge: 'ENCRYPTED',
      explanation:
        '로드밸런서(TLS 종단)가 서버 인증서와 세션 키 교환 응답을 보내 암호화 터널을 완성합니다.',
      csTip:
        '실무에서는 앱 서버마다 인증서를 관리하지 않고, 로드밸런서에서 TLS를 복호화(TLS Termination)한 뒤 내부망으로 넘기는 경우가 많습니다.',
      headers: [
        { key: 'Cipher Suite', value: 'TLS_AES_128_GCM_SHA256' },
        { key: 'Cert CN', value: '*.clicktodisk.dev' },
        { key: 'Negotiated', value: 'HTTP/2 (h2)' },
      ],
    });
  }

  // 4. HTTP Request to Load Balancer
  const httpReqOk = sendWithRetry((attempt, dropped) => ({
    phase: 'HTTP',
    label:
      attempt === 0
        ? 'HTTP POST /api/coupons/claim'
        : `HTTP 요청 패킷 재전송 #${attempt}`,
    from: 'browser',
    to: 'lb',
    durationMs: jitter(config.baseLatencyMs),
    dropped,
    retransmission: attempt > 0,
    badge: dropped ? 'DROP' : config.useTls ? 'HTTPS POST' : 'HTTP POST',
    explanation: dropped
      ? 'HTTP 요청 데이터가 담긴 TCP 세그먼트가 유실되었습니다. TCP가 자동으로 재전송합니다.'
      : '드디어 실제 선착순 쿠폰 발급 요청(POST)을 로드밸런서로 전송합니다.',
    csTip:
      '같은 TCP 연결 안에서 데이터가 유실되면 뒷 패킷들도 순서 보장을 위해 대기하는 Head-of-Line(HoL) Blocking이 발생합니다. QUIC(HTTP/3)이 UDP를 쓰는 이유입니다.',
    headers: [
      { key: 'Request', value: `POST /api/coupons/claim ${config.useTls ? 'HTTP/2' : 'HTTP/1.1'}` },
      { key: 'Host', value: 'coupon.clicktodisk.dev' },
      { key: 'X-Request-Id', value: `req-${String(requestId).padStart(4, '0')}` },
      { key: 'Body', value: '{"userId": "student_2026", "event": "open"}' },
    ],
  }));

  if (!httpReqOk) {
    pushEvent({
      phase: 'ERROR',
      label: 'HTTP 요청 전송 실패',
      from: 'lb',
      to: 'browser',
      durationMs: 0,
      dropped: false,
      retransmission: false,
      badge: 'ERR_NETWORK_CHANGED',
      explanation: 'HTTP 요청 패킷이 연속 유실되어 서버에 도달하지 못했습니다.',
      csTip: '클라이언트는 POST 요청 재시도 시 중복 발급을 막기 위해 멱등성 키(Idempotency-Key)를 함께 보내야 안전합니다.',
      headers: [{ key: 'Error', value: 'TCP_RETRANSMIT_EXCEEDED' }],
    });

    return {
      requestId,
      endpoint,
      succeeded: false,
      httpStatus: null,
      targetServer: null,
      droppedCount,
      retransmitCount,
      events,
      breakdown: { dnsMs, tcpMs, tlsMs, httpMs, totalMs: clockMs },
      summary: 'HTTP 요청 패킷이 연속 유실되어 응답을 받지 못했습니다.',
    };
  }

  // 5. Load Balancer -> App Server Routing
  const preferredServer: 'server-a' | 'server-b' =
    requestId % 2 === 1 ? 'server-a' : 'server-b';
  const fallbackServer: 'server-a' | 'server-b' =
    preferredServer === 'server-a' ? 'server-b' : 'server-a';

  const isHealthy = (server: 'server-a' | 'server-b') =>
    server === 'server-a' ? config.serverAHealthy : config.serverBHealthy;

  let chosenServer: 'server-a' | 'server-b' | null = preferredServer;
  let routedByFailover = false;

  if (config.lbStrategy === 'health-failover') {
    if (!isHealthy(preferredServer)) {
      if (isHealthy(fallbackServer)) {
        chosenServer = fallbackServer;
        routedByFailover = true;
      } else {
        chosenServer = null;
      }
    }
  }

  // Case A: All servers down under health-failover
  if (chosenServer === null) {
    pushEvent({
      phase: 'ERROR',
      label: '503 Service Unavailable',
      from: 'lb',
      to: 'browser',
      durationMs: jitter(config.baseLatencyMs),
      dropped: false,
      retransmission: false,
      badge: '503',
      explanation:
        '로드밸런서의 Health Check 결과 정상 작동 중인 앱 서버가 0대여서 즉시 503 오류를 반환했습니다.',
      csTip:
        '503은 서버 자체가 과부하이거나 가용 백엔드가 없을 때 반환됩니다. 최소 2개 이상의 가용 영역(AZ)에 서버를 분산하는 이유입니다.',
      headers: [
        { key: 'Status', value: '503 Service Unavailable' },
        { key: 'Healthy Upstreams', value: '0 / 2' },
        { key: 'Retry-After', value: '5' },
      ],
    });

    return {
      requestId,
      endpoint,
      succeeded: false,
      httpStatus: 503,
      targetServer: null,
      droppedCount,
      retransmitCount,
      events,
      breakdown: { dnsMs, tcpMs, tlsMs, httpMs, totalMs: clockMs },
      summary: '정상 동작 중인 앱 서버가 없어 503 Service Unavailable이 반환되었습니다.',
    };
  }

  // Case B: Round-Robin blindly sends to a dead server -> 502 Bad Gateway
  if (!isHealthy(chosenServer)) {
    const serverLabel = chosenServer === 'server-a' ? 'App Server A' : 'App Server B';
    pushEvent({
      phase: 'ERROR',
      label: `LB → ${serverLabel} 연결 실패`,
      from: 'lb',
      to: chosenServer,
      durationMs: jitter(15),
      dropped: true,
      retransmission: false,
      badge: 'ECONNREFUSED',
      explanation: `단순 Round-Robin 전략이 다운된 ${serverLabel}로 요청을 그대로 전달해 연결이 거부되었습니다.`,
      csTip:
        'Health Check 없는 로드밸런서는 죽은 서버에도 트래픽을 계속 보내 사용자에게 502 에러를 노출시킵니다.',
      headers: [
        { key: 'LB Strategy', value: 'round-robin (no health check)' },
        { key: 'Target Upstream', value: `${serverLabel} (DOWN)` },
        { key: 'Error', value: 'connect ECONNREFUSED 10.0.1.11:8080' },
      ],
    });

    pushEvent({
      phase: 'ERROR',
      label: 'HTTP 502 Bad Gateway',
      from: 'lb',
      to: 'browser',
      durationMs: jitter(config.baseLatencyMs),
      dropped: false,
      retransmission: false,
      badge: '502',
      explanation:
        '로드밸런서가 업스트림 서버로부터 유효한 응답을 받지 못해 브라우저에 502 Bad Gateway를 돌려줍니다.',
      csTip:
        '502 Bad Gateway는 프록시/로드밸런서 뒤의 앱 서버가 죽었거나 크래시했을 때 가장 흔히 보는 HTTP 상태 코드입니다.',
      headers: [
        { key: 'Status', value: '502 Bad Gateway' },
        { key: 'Server', value: 'clicktodisk-lb/1.0' },
        { key: 'Failed Upstream', value: serverLabel },
      ],
    });

    return {
      requestId,
      endpoint,
      succeeded: false,
      httpStatus: 502,
      targetServer: chosenServer,
      droppedCount,
      retransmitCount,
      events,
      breakdown: { dnsMs, tcpMs, tlsMs, httpMs, totalMs: clockMs },
      summary: `다운된 ${serverLabel}로 라우팅되어 502 Bad Gateway 장애가 발생했습니다.`,
    };
  }

  // Case C: Healthy upstream server processes request -> 200 OK
  const serverLabel = chosenServer === 'server-a' ? 'App Server A' : 'App Server B';
  const serverIp = chosenServer === 'server-a' ? '10.0.1.11:8080' : '10.0.1.12:8080';

  pushEvent({
    phase: 'HTTP',
    label: routedByFailover
      ? `LB → ${serverLabel} (페일오버 우회)`
      : `LB → ${serverLabel} 전달`,
    from: 'lb',
    to: chosenServer,
    durationMs: jitter(6),
    dropped: false,
    retransmission: false,
    badge: routedByFailover ? 'FAILOVER' : 'INTERNAL',
    explanation: routedByFailover
      ? `원래 차례였던 서버가 장애 상태임을 Health Check로 감지하고, 정상인 ${serverLabel}로 자동 우회했습니다.`
      : `로드밸런서가 내부 프라이빗 네트워크(VPC)를 통해 ${serverLabel}로 요청을 전달합니다.`,
    csTip:
      '로드밸런서는 X-Forwarded-For 헤더에 원래 사용자의 IP를 기록해 내부 앱 서버에 알려줍니다.',
    headers: [
      { key: 'Upstream', value: `${serverLabel} (${serverIp})` },
      { key: 'LB Strategy', value: config.lbStrategy },
      { key: 'Failover', value: routedByFailover ? 'YES (auto-rerouted)' : 'NO' },
      { key: 'X-Forwarded-For', value: '198.51.100.24' },
    ],
  });

  pushEvent({
    phase: 'HTTP',
    label: `${serverLabel} 처리 완료 (200 OK)`,
    from: chosenServer,
    to: 'lb',
    durationMs: jitter(18),
    dropped: false,
    retransmission: false,
    badge: '200 OK',
    explanation: `${serverLabel}가 쿠폰 발급 로직을 처리하고 JSON 응답을 로드밸런서로 반환했습니다. (다음 Stage 2에서 이 서버 내부의 동시성 충돌을 다룹니다!)`,
    csTip:
      'TTFB(Time To First Byte)에는 네트워크 왕복 시간뿐 아니라 앱 서버의 비즈니스 로직 처리 시간도 포함됩니다.',
    headers: [
      { key: 'Status', value: '200 OK' },
      { key: 'Served-By', value: serverLabel },
      { key: 'Processing Time', value: '18ms' },
      { key: 'Payload', value: '{"coupon":"OPEN-2026","remaining":99}' },
    ],
  });

  pushEvent({
    phase: 'HTTP',
    label: '최종 HTTP 응답 도착',
    from: 'lb',
    to: 'browser',
    durationMs: jitter(config.baseLatencyMs),
    dropped: false,
    retransmission: false,
    badge: '200 OK',
    explanation:
      '로드밸런서가 브라우저로 200 OK 응답을 전달하며 요청 하나의 네트워크 여정이 완료되었습니다.',
    csTip:
      '총 응답 시간은 DNS + TCP + TLS + HTTP 왕복 + 서버 처리 시간의 합입니다. 하단 Waterfall 차트에서 어느 구간이 가장 오래 걸렸는지 확인해 보세요.',
    headers: [
      { key: 'Status', value: '200 OK' },
      { key: 'Protocol', value: config.useTls ? 'HTTP/2 over TLS 1.3' : 'HTTP/1.1' },
      { key: 'X-Served-By', value: serverLabel },
      { key: 'Total Latency', value: `${clockMs}ms` },
    ],
  });

  return {
    requestId,
    endpoint,
    succeeded: true,
    httpStatus: 200,
    targetServer: chosenServer,
    droppedCount,
    retransmitCount,
    events,
    breakdown: { dnsMs, tcpMs, tlsMs, httpMs, totalMs: clockMs },
    summary: routedByFailover
      ? `장애 서버를 피해 ${serverLabel}로 페일오버 성공 (${clockMs}ms, 200 OK).`
      : `${serverLabel}에서 정상 응답을 받았습니다 (${clockMs}ms, 200 OK).`,
  };
}
