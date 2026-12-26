# Click to Disk

**요청 하나의 여정으로 배우는 CS · 인프라 인터랙티브 랩**

- **Live Demo (GitHub Pages):** https://redsunset.github.io/mobile-lab/
- **프로젝트 방향성 & 상세 로드맵:** [ROADMAP.md](./ROADMAP.md)

사용자의 클릭 한 번(`POST /api/coupons/claim`)이 브라우저를 떠나 네트워크, 서버 동시성, 캐시, 데이터베이스, 인프라 방어 계층을 통과하는 전체 과정을 직접 조작하며 이해하는 시리즈형 인터랙티브 시뮬레이터입니다.

## 로드맵

- **Stage 1 · 네트워크 입구** *(구현 완료)* — DNS 캐시(HIT/MISS), TCP 3-Way Handshake 및 패킷 손실·재전송(RTO), TLS 1.3, 로드밸런서(Round-Robin vs Health Check 페일오버), 지연 시간 Waterfall 분석, 3종 실전 미션
- **Stage 2 · 서버 동시성 & 락** *(구현 완료)* — 선착순 쿠폰 Race Condition, Mutex, Semaphore, Deadlock 재현 및 락 순서 통일(Lock Ordering) 해결, 20회 부하 테스트, 3종 실전 미션
- **Stage 3 · 메모리 & 캐시 계층** *(구현 완료)* — LRU · FIFO · LFU 캐시 교체 정책(직접 키 주입 가능), TTL 만료 시 Cache Stampede vs Singleflight 방어, 3종 실전 미션
- **Stage 4 · DB 인덱스 & 트랜잭션** *(구현 완료)* — B+Tree 단건·범위 검색(리프 연결 리스트) vs Full Scan 디스크 I/O 비교, Dirty Read vs MVCC 스냅샷 방어, 3종 실전 미션
- **Stage 5 · 트래픽 제어 & SRE** *(구현 완료)* — Token Bucket Rate Limiter(`429`), Circuit Breaker 상태 머신(`CLOSED → OPEN → HALF-OPEN`), HPA 오토스케일링, 3종 실전 미션

## 로컬 실행

```bash
npm install
npm run dev
```
