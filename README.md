# Click to Disk

**요청 하나의 여정으로 배우는 CS · 인프라 인터랙티브 랩**

- **Live Demo (GitHub Pages):** https://redsunset.github.io/mobile-lab/
- **프로젝트 방향성 & 상세 로드맵:** [ROADMAP.md](./ROADMAP.md)

사용자의 클릭 한 번(`POST /api/coupons/claim`)이 브라우저를 떠나 네트워크, 서버 동시성, 캐시, 데이터베이스, 인프라 방어 계층을 통과하는 전체 과정을 직접 조작하며 이해하는 5단계 인터랙티브 시뮬레이터입니다.

## 주요 기능

- **5단계 통합 시뮬레이터 (총 15개 실전 미션)**
  - **Stage 1 · 네트워크 입구** — DNS 캐시(HIT/MISS), TCP 3-Way Handshake, 첫 SYN 강제 드롭 및 재전송(RTO), TLS 1.3, 로드밸런서(`502` vs Health Check 페일오버), 지연 시간 Waterfall
  - **Stage 2 · 서버 동시성 & 락** — 선착순 쿠폰 Race Condition, Mutex, Semaphore(허용 2), Deadlock(A↔B) 및 락 순서 통일(A→B), 랜덤 Context Switch 20회 부하 테스트
  - **Stage 3 · 메모리 & 캐시 계층** — LRU · FIFO · LFU 캐시 교체(직접 키 주입 가능), TTL 만료 시 Cache Stampede vs Singleflight 요청 병합 방어
  - **Stage 4 · DB 인덱스 & 트랜잭션** — B+Tree 단건·범위 검색(리프 연결 리스트 `→`), 동적 `INSERT` 및 리프 노드 분할(Leaf Split & Copy-Up 승격), Full Table Scan I/O 비교, Dirty Read vs MVCC 스냅샷 방어
  - **Stage 5 · 트래픽 제어 & SRE** — Token Bucket Rate Limiter(`429`), Circuit Breaker 상태 머신(`CLOSED → OPEN → HALF-OPEN → CLOSED`), HPA 오토스케일링
- **학습 편의 & 공유 기능**
  - `localStorage` 기반 전체 미션 진척도(`X / 15`) 영구 저장 및 스테이지별 완료 체크(`✓`)
  - `?stage=` URL 동기화 및 원클릭 링크 복사
  - Stage 1~5 핵심 질문을 플래시카드로 자가 점검하는 **CS · 백엔드 기술면접 치트시트**

## 아키텍처

- `src/engine/`: UI와 완전히 분리된 5개 순수 TypeScript 시뮬레이션 엔진 + Vitest 단위 테스트(24개)
- `src/components/`: `NetworkLab`, `ConcurrencyLab`, `CacheLab`, `DatabaseLab`, `InfraLab` 및 공통 `PlaybackBar`, `MissionPanel`, `InterviewCheatsheetModal`
- `src/hooks/useMissionProgress.ts`: 15개 미션 진척도 영구 저장 훅
- `.github/workflows/deploy-pages.yml`: `main` 푸시 시 린트(`oxlint`) · 테스트(`vitest`) · 빌드 · GitHub Pages 자동 배포

## 로컬 실행 & 검증

```bash
npm install
npm run dev      # 로컬 개발 서버
npm run lint     # oxlint 정적 검사
npm test         # Vitest 단위 테스트 (24개)
npm run build    # TypeScript 검사 + 프로덕션 빌드
```
