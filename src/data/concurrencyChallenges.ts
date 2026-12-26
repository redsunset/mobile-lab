import type { ConcurrencyChallenge } from '../types/concurrency';

export const CONCURRENCY_CHALLENGES: ConcurrencyChallenge[] = [
  {
    id: 'trigger-race-condition',
    title: '미션 1 · Race Condition 초과 발급 터뜨리기',
    goal: '동기화 없이(락 없음) 스레드 수가 재고보다 많은 상태에서 실행해 쿠폰 초과 발급을 재현해 보세요.',
    hint: '전략을 "락 없음", 초기 재고를 2 이하, 동시 스레드를 3 이상으로 두고 실행하세요.',
    check: (result, config) =>
      config.lockMode === 'none' && result.oversoldCount > 0,
  },
  {
    id: 'fix-with-mutex',
    title: '미션 2 · Mutex로 초과 발급 0건 만들기',
    goal: '동시 스레드가 재고보다 많은 상태에서 Mutex를 적용해 초과 발급 없이 정확히 재고만큼만 발급해 보세요.',
    hint: '전략을 "Mutex (상호 배제)"로 바꾸고 다시 실행하세요.',
    check: (result, config) =>
      config.lockMode === 'mutex' &&
      config.threadCount > config.initialStock &&
      result.oversoldCount === 0 &&
      result.issuedCount === config.initialStock,
  },
  {
    id: 'reproduce-and-fix-deadlock',
    title: '미션 3 · Deadlock(교착 상태) 해결하기',
    goal: 'Lock A ↔ Lock B 순환 대기를 막기 위해 "락 순서 통일(A → B)" 전략으로 데드락 없이 요청을 완주해 보세요.',
    hint: '먼저 "Deadlock 버그"로 멈춤을 관찰한 뒤, "락 순서 통일 (A → B)"로 전환해 실행하세요.',
    check: (result, config) =>
      config.lockMode === 'lock-ordering' &&
      !result.deadlocked &&
      result.issuedCount === Math.min(config.initialStock, config.threadCount),
  },
];
