import type { StageDefinition } from '../types/stage';

export const STAGES: StageDefinition[] = [
  {
    id: 'stage-1-network',
    order: 1,
    shortTitle: '네트워크 입구',
    title: 'Stage 1 · 네트워크 입구',
    domain: '네트워크 · 인프라',
    summary:
      '브라우저 클릭부터 DNS, TCP 3-Way Handshake, TLS, 로드밸런서를 거쳐 서버에 닿기까지의 패킷 여정과 장애 대응을 시뮬레이션합니다.',
    status: 'available',
  },
  {
    id: 'stage-2-concurrency',
    order: 2,
    shortTitle: '서버 동시성',
    title: 'Stage 2 · 서버 동시성 & 락',
    domain: 'OS · 백엔드',
    summary:
      '선착순 쿠폰 요청이 동시에 몰릴 때 발생하는 Race Condition과 Deadlock을 재현하고 Mutex/Semaphore로 해결합니다.',
    status: 'available',
  },
  {
    id: 'stage-3-cache',
    order: 3,
    shortTitle: '메모리 & 캐시',
    title: 'Stage 3 · 메모리 & 캐시 계층',
    domain: '컴퓨터구조 · 성능',
    summary:
      'LRU · FIFO · LFU 캐시 교체 정책과 TTL 만료 시 발생하는 Cache Stampede 및 Singleflight 방어를 실험합니다.',
    status: 'available',
  },
  {
    id: 'stage-4-database',
    order: 4,
    shortTitle: 'DB 인덱스',
    title: 'Stage 4 · DB 인덱스 & 트랜잭션',
    domain: '데이터베이스',
    summary:
      'B+Tree 인덱스 탐색(단건·범위 검색)과 Full Table Scan의 디스크 I/O 차이, Dirty Read vs MVCC 격리 수준을 비교합니다.',
    status: 'available',
  },
  {
    id: 'stage-5-infra',
    order: 5,
    shortTitle: '인프라 방어',
    title: 'Stage 5 · 트래픽 제어 & SRE',
    domain: '인프라 · 분산시스템',
    summary:
      'Token Bucket Rate Limiter(429), Circuit Breaker 상태 머신, HPA 오토스케일링으로 트래픽 폭주와 연쇄 장애를 방어합니다.',
    status: 'available',
  },
];
