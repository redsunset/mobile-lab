import type { DatabaseChallenge } from '../types/database';

export const DATABASE_CHALLENGES: DatabaseChallenge[] = [
  {
    id: 'btree-beats-full-scan',
    title: '미션 1 · B+Tree 인덱스로 디스크 I/O 줄이기',
    goal: 'B+Tree 단건 조회를 실행해 Full Table Scan(4 I/O)보다 적은 2회 I/O로 레코드를 찾아보세요.',
    hint: '상단 "B+Tree 단건 조회" 프리셋을 눌러 Root → Leaf 경로로 2회 만에 찾는 과정을 확인하세요.',
    check: (result, config) =>
      config.mode === 'btree-point' &&
      result.matchedKeys.length === 1 &&
      result.totalDiskIo <= 2,
  },
  {
    id: 'btree-range-sibling-scan',
    title: '미션 2 · 리프 연결 리스트 범위 검색 체험',
    goal: 'B+Tree 범위 검색(BETWEEN)으로 2개 이상의 리프 노드를 포인터로 이어 스캔해 보세요.',
    hint: '상단 "B+Tree 범위 검색" 프리셋을 누르면 Leaf 간 연결 리스트(→) 탐색을 볼 수 있습니다.',
    check: (result, config) =>
      config.mode === 'btree-range' &&
      result.matchedKeys.length >= 4 &&
      result.visitedNodeIds.length >= 3,
  },
  {
    id: 'defend-dirty-read-mvcc',
    title: '미션 3 · MVCC 스냅샷으로 Dirty Read 막기',
    goal: 'READ COMMITTED(MVCC) 격리 수준을 적용해 롤백될 미커밋 데이터 읽기를 차단해 보세요.',
    hint: '먼저 "Dirty Read 버그"를 확인한 뒤 "MVCC 스냅샷 방어" 프리셋을 실행해 보세요.',
    check: (result, config) =>
      config.mode === 'tx-mvcc-safe' && !result.dirtyReadOccurred,
  },
];
