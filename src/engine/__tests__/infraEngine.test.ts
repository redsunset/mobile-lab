import { describe, expect, it } from 'vitest';
import { DEFAULT_INFRA_CONFIG, runInfraSimulation } from '../infraEngine';

describe('infraEngine (Stage 5)', () => {
  it('Token Bucket allows requests up to capacity + refill and rate-limits excess with 429', () => {
    const res = runInfraSimulation(
      {
        ...DEFAULT_INFRA_CONFIG,
        mode: 'rate-limiter',
        bucketCapacity: 3,
        burstRequests: 9,
      },
      1
    );

    expect(res.allowedCount).toBeGreaterThanOrEqual(3);
    expect(res.rateLimitedCount).toBeGreaterThan(0);
    expect(res.allowedCount + res.rateLimitedCount).toBe(9);
  });

  it('triggers cascading timeouts when Circuit Breaker is absent', () => {
    const res = runInfraSimulation(
      { ...DEFAULT_INFRA_CONFIG, mode: 'no-circuit-breaker' },
      2
    );

    expect(res.timeoutCount).toBe(7);
    expect(res.avgLatencyMs).toBe(3000);
    expect(res.circuitOpened).toBe(false);
  });

  it('transitions Circuit Breaker through CLOSED -> OPEN -> HALF-OPEN -> CLOSED', () => {
    const res = runInfraSimulation(
      {
        ...DEFAULT_INFRA_CONFIG,
        mode: 'circuit-breaker',
        failureThreshold: 3,
      },
      3
    );

    expect(res.circuitOpened).toBe(true);
    expect(res.circuitRecovered).toBe(true);
    expect(res.fastFailedCount).toBe(3);
    expect(res.avgLatencyMs).toBeLessThan(1000);
  });

  it('scales out instances during traffic spike and scales back in on cooldown', () => {
    const res = runInfraSimulation(
      { ...DEFAULT_INFRA_CONFIG, mode: 'autoscaling' },
      4
    );

    expect(res.peakInstances).toBe(6);
    expect(res.events[res.events.length - 1]?.instances).toBe(2);
  });
});
