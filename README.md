# Mobile Lab

**개발 · CS 인터랙티브 시각화 랩 아카이브**

- **Live Hub (GitHub Pages):** https://redsunset.github.io/mobile-lab/
- **프로젝트 방향성 & 상세 로드맵:** [ROADMAP.md](./ROADMAP.md)

글로만 읽던 네트워크, 운영체제, 데이터베이스, 인증/보안, AI/LLM, 컨테이너 원리를 직접 장애를 일으키고 해결하며 체감하는 인터랙티브 학습 허브입니다.

## 시리즈 라인업

1. **LAB 01 · Click to Disk** *(운영 중 · 5단계 · 15개 미션)*
   - **Stage 1 · 네트워크 입구** — DNS 캐시(HIT/MISS), TCP 3-Way Handshake, 첫 SYN 강제 드롭 및 재전송(RTO), TLS 1.3, 로드밸런서(`502` vs Health Check 페일오버), 지연 시간 Waterfall
   - **Stage 2 · 서버 동시성 & 락** — 선착순 쿠폰 Race Condition, Mutex, Semaphore(허용 2), Deadlock(A↔B) 및 락 순서 통일(A→B), 랜덤 Context Switch 20회 부하 테스트
   - **Stage 3 · 메모리 & 캐시 계층** — LRU · FIFO · LFU 캐시 교체(직접 키 주입), TTL 만료 시 Cache Stampede vs Singleflight 요청 병합 방어
   - **Stage 4 · DB 인덱스 & 트랜잭션** — B+Tree 단건·범위 검색(리프 연결 리스트 `→`), 동적 `INSERT` 및 리프 노드 분할(Leaf Split & Copy-Up 승격), Full Scan I/O 비교, Dirty Read vs MVCC 스냅샷 방어
   - **Stage 5 · 트래픽 제어 & SRE** — Token Bucket Rate Limiter(`429`), Circuit Breaker 상태 머신(`CLOSED → OPEN → HALF-OPEN → CLOSED`), HPA 오토스케일링
2. **LAB 02 · Auth & CORS Lab** *(예정)* — CORS Preflight, 세션 vs JWT, OAuth 2.0, XSS/CSRF
3. **LAB 03 · LLM & Agent Lab** *(예정)* — Tokenizer, Context Window, RAG, Tool Calling 루프
4. **LAB 04 · Docker & Linux Lab** *(예정)* — Namespace · cgroups 격리, Dockerfile 레이어 캐시

## 공통 기능 & 아키텍처

- **허브 & 라우팅**: 허브 메인(`HubHome`) ↔ 하위 랩 네비게이션, `?lab=&stage=` URL 동기화 및 링크 복사
- **학습 편의**: `localStorage` 기반 15개 미션 진척도 영구 저장, Stage 1~5 연계 **CS · 백엔드 기술면접 치트시트** 플래시카드
- **구조**: `src/engine/`(순수 TypeScript 시뮬레이션 엔진 + Vitest 24개 테스트) · `src/hooks/`(상태·진척도 훅) · `src/components/`(반응형 UI 및 공통 `PlaybackBar`, `MissionPanel`)
- **CI/CD**: `.github/workflows/deploy-pages.yml` (`main` 푸시 시 `oxlint` → `vitest` → `build` → GitHub Pages 자동 배포)

## 로컬 실행 & 검증

```bash
npm install
npm run dev      # 로컬 개발 서버
npm run lint     # oxlint 정적 검사
npm test         # Vitest 단위 테스트 (24개)
npm run build    # TypeScript 검사 + 프로덕션 빌드
```
