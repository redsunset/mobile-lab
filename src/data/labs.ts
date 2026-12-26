export type LabId =
  | 'click-to-disk'
  | 'auth-cors-lab'
  | 'llm-agent-lab'
  | 'docker-linux-lab';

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
    id: 'auth-cors-lab',
    order: 2,
    title: 'Auth & CORS Lab',
    subtitle: '세션 vs JWT · OAuth 2.0 · CORS 에러 디버깅',
    description:
      '프론트엔드와 백엔드가 매일 마주치는 CORS Preflight 차단 원리, 쿠키·세션과 JWT 토큰 인증, OAuth 2.0 로그인 흐름을 패킷과 헤더로 시각화합니다.',
    topics: ['CORS', 'JWT · Session', 'OAuth 2.0', 'XSS · CSRF'],
    status: 'planned',
  },
  {
    id: 'llm-agent-lab',
    order: 3,
    title: 'LLM & Agent Lab',
    subtitle: '토큰화 · 컨텍스트 윈도우 · RAG · 도구 호출 루프',
    description:
      '현대 AI가 텍스트를 토큰으로 쪼개고, 컨텍스트와 RAG 문서 검색을 거쳐 외부 도구(Tool Use)를 호출하며 문제를 해결하는 에이전트 루프를 체험합니다.',
    topics: ['Tokenizer', 'Context Window', 'RAG', 'Tool Calling'],
    status: 'planned',
  },
  {
    id: 'docker-linux-lab',
    order: 4,
    title: 'Docker & Linux Lab',
    subtitle: '네임스페이스 격리 · cgroups · 이미지 레이어 캐시',
    description:
      '컨테이너가 VM과 어떻게 다른지, 리눅스 네임스페이스·cgroups 격리와 Dockerfile 레이어 캐시 최적화 원리를 직접 만져보며 이해합니다.',
    topics: ['Docker', 'Namespace', 'cgroups', 'Layer Cache'],
    status: 'planned',
  },
];
