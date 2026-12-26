export type LabId =
  | 'click-to-disk'
  | 'git-branch-lab'
  | 'os-memory-lab'
  | 'linux-shell-lab';

export interface LabDefinition {
  id: LabId;
  order: number;
  title: string;
  subtitle: string;
  description: string;
  topics: string[];
  status: 'available' | 'planned';
}

export const LABS: LabDefinition[] = [
  {
    id: 'click-to-disk',
    order: 1,
    title: 'Click to Disk',
    subtitle: '요청 하나의 여정으로 배우는 CS · 인프라 (5단계)',
    description:
      '브라우저 클릭 한 번이 DNS, TCP, 서버 동시성 락, 캐시, B+Tree 인덱스, SRE 방어 계층을 통과하는 전체 과정을 직접 조작하며 체험합니다.',
    topics: ['네트워크', '동시성 · OS', '캐시', 'B+Tree DB', 'SRE'],
    status: 'available',
  },
  {
    id: 'git-branch-lab',
    order: 2,
    title: 'Git Internals Lab',
    subtitle: '커밋 그래프 · 브랜치 · Merge vs Rebase',
    description:
      'HEAD와 브랜치 포인터의 동작, Merge와 Rebase가 커밋 히스토리를 바꾸는 방식, 충돌 해결 원리를 시각적으로 실험합니다.',
    topics: ['Git DAG', 'Rebase', 'Cherry-pick'],
    status: 'planned',
  },
  {
    id: 'os-memory-lab',
    order: 3,
    title: 'Virtual Memory Lab',
    subtitle: '스택 · 힙 · 페이지 테이블 & TLB',
    description:
      '가상 주소가 페이지 테이블과 TLB를 거쳐 물리 메모리에 매핑되고 페이지 폴트가 발생하는 과정을 단계별로 추적합니다.',
    topics: ['Paging', 'TLB', 'Page Fault'],
    status: 'planned',
  },
  {
    id: 'linux-shell-lab',
    order: 4,
    title: 'Linux & Container Lab',
    subtitle: '프로세스 · 권한 · 네임스페이스 격리',
    description:
      '리눅스 프로세스 트리, 파일 권한, 네임스페이스와 cgroups로 컨테이너가 격리되는 원리를 직접 만져보며 이해합니다.',
    topics: ['Linux', 'Namespace', 'cgroups'],
    status: 'planned',
  },
];
