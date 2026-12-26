import type { InfraChallenge } from '../types/infra';

export const INFRA_CHALLENGES: InfraChallenge[] = [
  {
    id: 'rate-limit-429',
    title: '미션 1 · Token Bucket으로 폭주 트래픽 429 차단',
    goal: '버킷 용량보다 많은 버스트 요청을 보내 초과 트래픽이 429 Too Many Requests로 차단되는 과정을 확인하세요.',
    hint: '상단 "Token Bucket (429)" 프리셋을 실행하거나 버스트 요청 수를 버킷 용량보다 크게 두세요.',
    check: (result, config) =>
      config.mode === 'rate-limiter' &&
      result.allowedCount >= 1 &&
      result.rateLimitedCount >= 2,
  },
  {
    id: 'circuit-breaker-lifecycle',
    title: '미션 2 · Circuit Breaker 차단 후 자동 복구 완주',
    goal: '외부 API 장애 시 OPEN 상태로 Fast Fail 차단한 뒤 HALF-OPEN → CLOSED로 자동 복구되는 전체 생명주기를 확인하세요.',
    hint: '상단 "Circuit Breaker 복구" 프리셋을 눌러 실행해 보세요.',
    check: (result, config) =>
      config.mode === 'circuit-breaker' &&
      result.circuitOpened &&
      result.circuitRecovered &&
      result.fastFailedCount >= 1,
  },
  {
    id: 'autoscale-peak-defense',
    title: '미션 3 · 오토스케일링으로 피크 트래픽 방어',
    goal: '트래픽 급증 시 인스턴스를 4대 이상으로 자동 Scale-out해 응답 지연을 안정화해 보세요.',
    hint: '상단 "오토스케일링 (HPA)" 프리셋을 실행해 2대 → 6대 확장과 축소 과정을 확인하세요.',
    check: (result, config) =>
      config.mode === 'autoscaling' && result.peakInstances >= 4,
  },
];
