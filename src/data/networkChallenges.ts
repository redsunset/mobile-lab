import type { NetworkChallenge } from '../types/network';

export const NETWORK_CHALLENGES: NetworkChallenge[] = [
  {
    id: 'dns-cache-speedup',
    title: '미션 1 · DNS 캐시로 지연 줄이기',
    goal: 'DNS 캐시를 켜고(HIT) 요청을 성공시켜 DNS 조회 시간을 1ms로 줄여보세요.',
    hint: '설정 패널에서 "DNS 캐시"를 켠 뒤 요청 보내기를 눌러보세요.',
    check: (result, config) =>
      result.succeeded && config.dnsCached && result.breakdown.dnsMs <= 2,
  },
  {
    id: 'observe-tcp-retransmit',
    title: '미션 2 · 패킷 손실과 TCP 재전송 체험',
    goal: '패킷 손실률을 높여 최소 1회 이상의 패킷 유실 및 TCP 재전송이 발생한 뒤에도 200 OK를 받아보세요.',
    hint: '패킷 손실률을 25~40% 정도로 올리고 요청을 몇 번 보내 재전송으로 살아남는 과정을 관찰하세요.',
    check: (result) =>
      result.succeeded && result.retransmitCount >= 1 && result.droppedCount >= 1,
  },
  {
    id: 'lb-failover-rescue',
    title: '미션 3 · 서버 1대 장애 우회하기',
    goal: 'App Server A를 다운시킨 상태에서 502 에러 대신 Health Check 페일오버로 200 OK를 받아보세요.',
    hint: 'App Server A를 "장애(DOWN)"로 바꾸고, 로드밸런서 전략을 "Health Check 페일오버"로 전환하세요.',
    check: (result, config) =>
      result.succeeded &&
      !config.serverAHealthy &&
      config.serverBHealthy &&
      config.lbStrategy === 'health-failover' &&
      result.targetServer === 'server-b',
  },
];
