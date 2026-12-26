# Click to Disk — 프로젝트 방향성 & 로드맵

> **하나의 요청(`POST /api/coupons/claim`)이 브라우저를 떠나 디스크에 기록되기까지의 여정을 직접 조작하며 배우는 CS · 인프라 인터랙티브 랩**

- **Live Demo:** https://redsunset.github.io/mobile-lab/
- **Repository:** https://github.com/redsunset/mobile-lab

---

## 1. 프로젝트 비전 & 핵심 원칙

### 왜 이 프로젝트를 만드는가?
AI 채팅은 CS 개념을 글로 잘 설명해 주지만, 사람은 **직접 값을 망가뜨리고, 패킷이 유실되는 걸 보고, 동시성 충돌을 일부러 터뜨려 볼 때** 비로소 직관적으로 이해합니다.

이 프로젝트는 **"그냥 AI한테 물어보면 안 되나?"**라는 질문에 아래 3가지로 답하는 것을 목표로 합니다.
1. **직접 만지는 시각화**: 정적인 글이 아니라 슬라이더·토글·장애 주입으로 시스템 반응을 즉시 체감
2. **하나의 연결된 세계관**: 따로 노는 미니 앱이 아니라, *선착순 쿠폰 요청 하나*가 네트워크 → 서버 동시성 → 캐시 → DB → 인프라 방어 계층을 통과하는 연속 스토리
3. **모바일에서도 쾌적한 학습**: 이동 중이나 틈날 때 스마트폰으로도 조작·실험·복습이 가능한 반응형 설계

---

## 2. 단순 토이 프로젝트를 넘어서는 4가지 품질 기준

AI로 프로토타입을 빠르게 만들 수 있는 시대에, 실제 사용자와 취업 포트폴리오 모두에서 경쟁력을 갖추기 위해 아래 기준을 지킵니다.

- [ ] **진짜 원리 구현**: 겉모양 애니메이션에 그치지 않고, 실제 CS 알고리즘·자료구조·프로토콜 동작(재전송 RTO, 락/데드락, LRU, B+Tree 등)을 결정론적 시뮬레이션 엔진으로 구현
- [ ] **시리즈 완성도**: Stage 1부터 순차적으로 연결해 하나의 통합 학습 플랫폼으로 발전
- [ ] **공학적 검증 & 실제 피드백**: 시뮬레이션 엔진 단위 테스트(Vitest) 구축 및 커뮤니티·학부 동기 피드백을 받아 개선한 이력 남기기
- [ ] **내 언어로 설명 가능한 이해**: 각 Stage를 만들며 다룬 CS 개념(502 vs 503, 지수 백오프, Race Condition, 인덱스 I/O 등)을 면접과 실무에서 직접 설명할 수 있는 수준으로 내재화

---

## 3. 단계별 로드맵 (Stage 1 ~ 5)

### Stage 1 · 네트워크 입구 *(네트워크 · 인프라)*
- [x] Vite + React + TypeScript 기반 확장형 5단계 플랫폼 뼈대 구축
- [x] 결정론적 네트워크 시뮬레이션 엔진 (`src/engine/networkEngine.ts`)
  - DNS 캐시(HIT/MISS), TCP 3-Way Handshake, TLS 1.3, HTTP 요청 흐름
  - 패킷 손실률에 따른 DROP 및 지수 백오프 재전송(RTO)
  - 서버 장애 주입 및 로드밸런서 전략 비교 (단순 Round-Robin `502` vs Health Check 페일오버 `200`)
- [x] 인터랙티브 토폴로지 캔버스, 구간별 지연 시간 Waterfall, 패킷 헤더 분석기, 3종 실전 미션
- [x] GitHub Actions 기반 GitHub Pages 자동 배포
- [x] *(고도화)* 시뮬레이션 엔진 단위 테스트(Vitest) 및 CI 자동 검증 추가
- [ ] *(고도화)* HTTP/1.1 Keep-Alive vs HTTP/2 멀티플렉싱(HoL Blocking) 비교 모드
- [ ] *(고도화)* TCP 혼잡 제어(Slow Start / AIMD) 그래프 또는 특정 패킷 직접 클릭 드롭 기능

### Stage 2 · 서버 동시성 & 락 *(OS · 백엔드)*
- [x] 선착순 쿠폰 재고에 여러 요청(스레드)이 동시 진입하는 타임라인(스윔레인) 시뮬레이터
- [x] 락 없이 실행 시 Race Condition(초과 발급) 재현
- [x] Mutex / Semaphore(허용 2) / Deadlock 버그(A↔B 순환 대기) / 락 순서 통일(A→B) 해결 및 3종 실전 미션

### Stage 3 · 메모리 & 캐시 계층 *(컴퓨터구조 · 성능)*
- [x] LRU / FIFO / LFU 캐시 교체 정책 시뮬레이터 (메모리 슬롯 시각화 + 키 직접 주입)
- [x] 캐시 만료 시 트래픽 폭주(Cache Stampede) 체험 및 Singleflight 요청 병합 방어 전략 비교
- [ ] *(확장)* 가상 메모리 페이지 테이블 / 페이지 폴트 시각화

### Stage 4 · DB 인덱스 & 트랜잭션 *(데이터베이스)*
- [x] B+Tree 인덱스 단건·범위 검색(리프 연결 리스트 순차 탐색) SVG 시뮬레이터
- [x] Full Table Scan vs Index Scan의 디스크 I/O 횟수 및 100만 건 환산 비교
- [x] 트랜잭션 격리 수준(READ UNCOMMITTED Dirty Read vs MVCC READ COMMITTED) 재현 및 3종 미션

### Stage 5 · 트래픽 제어 & SRE *(인프라 · 분산시스템)*
- [x] Token Bucket Rate Limiter (`429 Too Many Requests`) 잔량 게이지 시뮬레이터
- [x] Circuit Breaker 상태 전이(`CLOSED → OPEN → HALF-OPEN → CLOSED`)로 연쇄 장애 차단 및 자동 복구
- [x] 트래픽 급증 시 HPA 오토스케일링(2→6→2 파드) 및 지연 시간 안정화 시뮬레이션 + 3종 미션

---

## 4. 피드백 & 운영 계획

- **배포 방식**: `main` 브랜치 푸시 시 GitHub Actions(`.github/workflows/deploy-pages.yml`)로 자동 배포
- **검증 루프**: Stage 1~2가 안정화되면 에브리타임, 개발자 커뮤니티(GeekNews 등), 학부 동기들에게 라이브 URL을 공유해 실제 사용자 피드백을 수집하고 우선순위에 따라 개선
