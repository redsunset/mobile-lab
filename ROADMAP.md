# Mobile Lab — 프로젝트 방향성 & 로드맵

> **개발 · CS 핵심 원리를 직접 조작하고 장애를 재현하며 배우는 인터랙티브 시각화 허브**

- **Live Hub:** https://redsunset.github.io/mobile-lab/
- **Repository:** https://github.com/redsunset/mobile-lab

---

## 1. 프로젝트 비전 & 핵심 원칙

### 왜 이 프로젝트를 만드는가?
AI 채팅은 CS 개념을 글로 잘 설명해 주지만, 사람은 **직접 값을 망가뜨리고, 패킷이 유실되는 걸 보고, 동시성 충돌을 일부러 터뜨려 볼 때** 비로소 직관적으로 이해합니다.

이 프로젝트는 **"그냥 AI한테 물어보면 안 되나?"**라는 질문에 아래 3가지로 답하는 것을 목표로 합니다.
1. **직접 만지는 시각화**: 정적인 글이 아니라 슬라이더·토글·장애 주입으로 시스템 반응을 즉시 체감
2. **시리즈형 통합 아카이브**: 허브 메인(`HubHome`) 아래에 주제별 인터랙티브 랩을 체계적으로 축적
3. **모바일에서도 쾌적한 학습**: 이동 중이나 틈날 때 스마트폰으로도 조작·실험·복습이 가능한 반응형 설계

---

## 2. 단순 토이 프로젝트를 넘어서는 4가지 품질 기준

- [x] **진짜 원리 구현**: 재전송 RTO, Race Condition/Deadlock, LRU/LFU/Singleflight, 동적 B+Tree 리프 분할, Token Bucket/Circuit Breaker를 결정론적 TypeScript 엔진으로 구현
- [x] **시리즈 & 허브 완성도**: 허브 메인(`HubHome`) + LAB 01(Stage 1~5) 전체 연결 및 공통 컴포넌트(`PlaybackBar`, `MissionPanel`, `useMissionProgress`) 리팩토링 완료
- [x] **공학적 검증**: 5개 시뮬레이션 엔진 Vitest 단위 테스트(24개) + `oxlint` + GitHub Actions CI 자동 배포 구축
- [ ] **실제 유저 피드백 & 내 언어로 설명하기**: 커뮤니티·학부 동기 공유 후 피드백 반영, 면접 치트시트로 모든 핵심 개념을 스스로 설명할 수 있도록 내재화

---

## 3. 허브 시리즈 로드맵 (LAB 01 ~ 04)

- [x] **허브 메인 & 라우팅** (`HubHome.tsx`, `src/data/labs.ts`, `?lab=&stage=` URL 동기화)
- [x] **LAB 01 · Click to Disk** *(5단계 · 15개 미션 · 운영 중)*
- [ ] **LAB 02 · Auth & CORS Lab** *(CORS Preflight · 세션 vs JWT · OAuth 2.0 · XSS/CSRF)*
- [ ] **LAB 03 · LLM & Agent Lab** *(Tokenizer · Context Window · RAG · Tool Calling 루프)*
- [ ] **LAB 04 · Docker & Linux Lab** *(Namespace · cgroups 격리 · Dockerfile 레이어 캐시)*

---

## 4. LAB 01 · Click to Disk 상세 로드맵 (Stage 1 ~ 5)

### 공통 플랫폼 & UX
- [x] 5단계 통합 탭 네비게이션 및 모바일 우선 상단 퀵 액션·원탭 시나리오 프리셋
- [x] `localStorage` 기반 15개 미션 진척도 영구 저장 (`미션 X / 15` 배지 & 스테이지별 `✓`)
- [x] `?lab=&stage=` URL 동기화 및 원클릭 링크 복사 공유
- [x] Stage 1~5 연계 **CS · 백엔드 기술면접 치트시트** 플래시카드 모달

### Stage 1 · 네트워크 입구 *(네트워크 · 인프라)*
- [x] 결정론적 네트워크 시뮬레이션 엔진 (`src/engine/networkEngine.ts`)
  - DNS 캐시(HIT/MISS), TCP 3-Way Handshake, TLS 1.3, HTTP 요청 흐름
  - 패킷 손실률 및 첫 TCP SYN 강제 드롭에 따른 지수 백오프 재전송(RTO)
  - 서버 장애 주입 및 로드밸런서 전략 비교 (단순 Round-Robin `502` vs Health Check 페일오버 `200`)
- [x] 인터랙티브 토폴로지 캔버스, 구간별 지연 시간 Waterfall, 패킷 헤더 분석기, 3종 실전 미션
- [ ] *(선택 확장)* HTTP/1.1 Keep-Alive vs HTTP/2 멀티플렉싱(HoL Blocking) 비교 모드

### Stage 2 · 서버 동시성 & 락 *(OS · 백엔드)*
- [x] 선착순 쿠폰 재고 동시 진입 스레드 스윔레인 시뮬레이터 (`src/engine/concurrencyEngine.ts`)
- [x] 락 없음(Race Condition), Mutex, Semaphore(허용 2), Deadlock(A↔B), 락 순서 통일(A→B) 및 3종 미션
- [x] 랜덤 CPU Context Switch 20회 연속 부하 테스트(Heisenbug 버그 발생률 통계)

### Stage 3 · 메모리 & 캐시 계층 *(컴퓨터구조 · 성능)*
- [x] LRU / FIFO / LFU 캐시 교체 정책 시뮬레이터 (메모리 슬롯 시각화 + 키 직접 주입)
- [x] TTL 만료 시 Cache Stampede 체험 및 Singleflight 요청 병합 방어 전략 비교 + 3종 미션
- [ ] *(선택 확장)* 가상 메모리 페이지 테이블 / 페이지 폴트 시각화

### Stage 4 · DB 인덱스 & 트랜잭션 *(데이터베이스)*
- [x] B+Tree 인덱스 단건·범위 검색(리프 연결 리스트 순차 탐색) SVG 시뮬레이터
- [x] B+Tree 동적 `INSERT` 및 리프 페이지 분할(Leaf Split & Root Copy-Up 승격)
- [x] Full Table Scan vs Index Scan 디스크 I/O 및 100만 건 환산 비교
- [x] 트랜잭션 격리 수준(READ UNCOMMITTED Dirty Read vs MVCC READ COMMITTED) 재현 및 3종 미션

### Stage 5 · 트래픽 제어 & SRE *(인프라 · 분산시스템)*
- [x] Token Bucket Rate Limiter (`429 Too Many Requests`) 잔량 게이지 시뮬레이터
- [x] Circuit Breaker 상태 전이(`CLOSED → OPEN → HALF-OPEN → CLOSED`)로 연쇄 장애 차단 및 자동 복구
- [x] 트래픽 급증 시 HPA 오토스케일링(2→6→2 파드) 및 지연 시간 안정화 시뮬레이션 + 3종 미션

---

## 4. 피드백 & 운영 계획

- **배포 방식**: `main` 브랜치 푸시 시 GitHub Actions(`.github/workflows/deploy-pages.yml`)에서 `lint → test → build → deploy` 자동 실행
- **다음 스텝**: 에브리타임, 개발자 커뮤니티(GeekNews 등), 학부 동기들에게 라이브 URL을 공유해 실제 사용자 피드백을 수집하고 우선순위에 따라 개선
