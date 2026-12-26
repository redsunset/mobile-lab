import type { CacheChallenge } from '../types/cache';

export const CACHE_CHALLENGES: CacheChallenge[] = [
  {
    id: 'lru-high-hit-rate',
    title: '미션 1 · LRU로 캐시 히트율 40% 이상 만들기',
    goal: 'LRU 교체 정책으로 인기 키 반복 시나리오를 실행해 캐시 히트율 40% 이상을 달성해 보세요.',
    hint: '상단 "인기 키 반복 (LRU)" 프리셋을 누르거나, 정책을 LRU로 두고 같은 키를 여러 번 요청해 보세요.',
    check: (result, config) =>
      config.mode === 'eviction' &&
      config.policy === 'lru' &&
      result.hits >= 2 &&
      result.hitRatePct >= 40,
  },
  {
    id: 'reproduce-stampede',
    title: '미션 2 · Cache Stampede DB 폭주 확인하기',
    goal: 'TTL 만료 직후 동시 요청이 전부 DB로 몰리는 Cache Stampede 장애를 재현해 보세요.',
    hint: '상단 "Stampede 장애" 프리셋을 눌러 동시 요청들이 DB를 한꺼번에 때리는 과정을 확인하세요.',
    check: (result, config) =>
      config.mode === 'stampede-bug' && result.dbQueries >= 4,
  },
  {
    id: 'defend-with-singleflight',
    title: '미션 3 · Singleflight로 DB 쿼리 1회로 방어하기',
    goal: 'Singleflight 요청 병합을 적용해 동시 요청이 몰려도 DB 쿼리를 단 1회로 막아보세요.',
    hint: '상단 "Singleflight 방어" 프리셋을 눌러 리더 요청 1개만 DB를 조회하는 과정을 확인하세요.',
    check: (result, config) =>
      config.mode === 'stampede-protected' &&
      result.dbQueries === 1 &&
      result.coalescedCount >= 3,
  },
];
