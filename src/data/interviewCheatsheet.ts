import type { StageId } from '../types/stage';

export interface InterviewQuestionCard {
  id: string;
  stageId: StageId;
  stageLabel: string;
  question: string;
  answer: string;
  keywords: string[];
}

export const INTERVIEW_CHEATSHEET: InterviewQuestionCard[] = [
  {
    id: 'q-dns-tcp',
    stageId: 'stage-1-network',
    stageLabel: '01 네트워크',
    question: '브라우저에 URL을 입력하면 서버에 닿기까지 어떤 단계를 거치나요?',
    answer:
      'OS/브라우저 DNS 캐시 확인(미스 시 UDP 53 외부 질의) → IP 획득 후 TCP 3-Way Handshake(SYN/SYN-ACK/ACK) → HTTPS라면 TLS 1.3 1-RTT 키 교환 → HTTP 요청 전송 → 로드밸런서(TLS 종단 및 라우팅)를 거쳐 앱 서버에 도착합니다.',
    keywords: ['DNS TTL', '3-Way Handshake', 'TLS 1.3', 'TLS Termination'],
  },
  {
    id: 'q-502-503',
    stageId: 'stage-1-network',
    stageLabel: '01 네트워크',
    question: 'HTTP 502 Bad Gateway와 503 Service Unavailable의 차이는?',
    answer:
      '502는 로드밸런서/프록시가 뒤쪽 업스트림 서버에 연결했지만 다운·크래시 등으로 유효한 응답을 받지 못했을 때 발생합니다. 503은 Health Check 결과 가용한 백엔드 서버가 0대이거나 서버가 과부하로 요청을 일시 거부할 때 반환됩니다.',
    keywords: ['502', '503', 'Health Check', 'Failover'],
  },
  {
    id: 'q-mutex-semaphore',
    stageId: 'stage-2-concurrency',
    stageLabel: '02 동시성',
    question: 'Mutex와 Counting Semaphore의 차이는 무엇인가요?',
    answer:
      'Mutex는 락을 잡은 스레드만 해제할 수 있는 소유권 기반 1인용 상호 배제(Mutual Exclusion)입니다. Counting Semaphore는 동시에 최대 K개 스레드 진입을 허용하는 출입 통제기이므로, K>1이면 내부 공유 변수 보호에는 여전히 Race Condition이 생길 수 있습니다.',
    keywords: ['Mutual Exclusion', 'Race Condition', 'Lost Update'],
  },
  {
    id: 'q-deadlock',
    stageId: 'stage-2-concurrency',
    stageLabel: '02 동시성',
    question: 'Deadlock(교착 상태)이 발생하는 4조건과 실무 해결책은?',
    answer:
      '상호배제, 점유와 대기, 비선점, 순환 대기(Circular Wait) 4조건이 모두 충족될 때 발생합니다. 실무에서는 모든 스레드가 리소스 ID 오름차순 등 고정된 순서(Lock Ordering, 예: 항상 A→B)로 락을 획득하게 해 순환 대기를 원천 차단합니다.',
    keywords: ['Circular Wait', 'Lock Ordering', 'Coffman 4조건'],
  },
  {
    id: 'q-lru-lfu',
    stageId: 'stage-3-cache',
    stageLabel: '03 캐시',
    question: 'LRU와 LFU 캐시 교체 정책은 각각 언제 유리한가요?',
    answer:
      'LRU는 최근에 쓰인 데이터를 유지해 일반적인 시간적 지역성에 강하지만, 일회성 대량 스캔이 들어오면 기존 인기 키가 다 밀려나는 Cache Pollution에 취약합니다. LFU는 누적 접근 빈도가 높은 인기 키를 스캔 오염으로부터 지켜내는 데 강합니다.',
    keywords: ['LRU', 'LFU', 'Temporal Locality', 'Cache Pollution'],
  },
  {
    id: 'q-stampede',
    stageId: 'stage-3-cache',
    stageLabel: '03 캐시',
    question: 'Cache Stampede(Thundering Herd)는 무엇이며 어떻게 막나요?',
    answer:
      '인기 키의 TTL이 만료된 직후 수많은 동시 요청이 모두 Cache Miss를 만나 DB로 한꺼번에 쿼리를 날려 DB가 다운되는 장애입니다. Singleflight(리더 1건만 DB 조회 후 결과 공유), TTL 랜덤 지터, 만료 전 비동기 선갱신으로 방어합니다.',
    keywords: ['TTL 만료', 'Singleflight', 'Request Coalescing'],
  },
  {
    id: 'q-btree',
    stageId: 'stage-4-database',
    stageLabel: '04 DB 인덱스',
    question: 'DB 인덱스로 Hash나 이진 트리 대신 B+Tree를 쓰는 이유는?',
    answer:
      'B+Tree는 한 노드에 수백 개 키를 담아 트리 높이가 3~4로 매우 낮아(O(log N) 디스크 I/O) 100만 건도 3~4번 만에 찾습니다. 또한 모든 데이터가 리프 노드에 정렬되고 연결 리스트(Sibling Pointer)로 이어져 BETWEEN·ORDER BY 범위 검색에 압도적으로 유리합니다.',
    keywords: ['B+Tree', 'Page Split', 'Sibling Pointer', 'UUIDv7'],
  },
  {
    id: 'q-mvcc',
    stageId: 'stage-4-database',
    stageLabel: '04 DB 인덱스',
    question: 'MVCC는 어떻게 락 없이 Dirty Read를 막나요?',
    answer:
      '데이터를 수정할 때 이전 커밋 버전을 Undo Log에 스냅샷으로 보존합니다. 다른 트랜잭션이 SELECT할 때 미커밋 변경본 대신 Undo Log의 확정 스냅샷을 읽게 해, 읽기가 쓰기를 락으로 막지 않으면서도(Non-blocking Read) 격리 수준을 보장합니다.',
    keywords: ['MVCC', 'Undo Log', 'Dirty Read', 'READ COMMITTED'],
  },
  {
    id: 'q-ratelimit-cb',
    stageId: 'stage-5-infra',
    stageLabel: '05 인프라·SRE',
    question: 'Rate Limiter와 Circuit Breaker는 각각 어떤 장애를 막나요?',
    answer:
      'Rate Limiter(예: Token Bucket)는 앞단에서 봇·트래픽 폭주를 429로 차단해 내부 서버를 보호합니다. Circuit Breaker는 뒤쪽 외부 API 장애 시 회로를 OPEN해 5ms Fast Fail로 스레드 풀 고갈(연쇄 장애)을 막고, HALF-OPEN 프로브로 자동 복구합니다.',
    keywords: ['Token Bucket', '429', 'Fast Fail', 'Self-Healing'],
  },
  {
    id: 'q-hpa',
    stageId: 'stage-5-infra',
    stageLabel: '05 인프라·SRE',
    question: '오토스케일링(HPA)에서 Scale-in에 쿨다운을 두는 이유는?',
    answer:
      '트래픽이 임계치 근처에서 오르내릴 때 인스턴스를 계속 늘렸다 줄였다 반복하는 Thrashing(플래핑)을 막기 위해서입니다. Scale-out은 지연 방어를 위해 빠르게, Scale-in은 안정성을 위해 쿨다운 후 천천히 줄입니다.',
    keywords: ['HPA', 'Scale-out', 'Cooldown', 'Thrashing'],
  },
];
