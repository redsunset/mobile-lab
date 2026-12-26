import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NETWORK_CONFIG,
  runNetworkSimulation,
} from '../networkEngine';

describe('networkEngine (Stage 1)', () => {
  it('completes a healthy HTTPS request with DNS miss and 200 OK', () => {
    const result = runNetworkSimulation(
      { ...DEFAULT_NETWORK_CONFIG, seed: 42 },
      1
    );

    expect(result.succeeded).toBe(true);
    expect(result.httpStatus).toBe(200);
    expect(result.targetServer).toBe('server-a');
    expect(result.breakdown.dnsMs).toBeGreaterThan(2);
    expect(result.breakdown.tlsMs).toBeGreaterThan(0);
    expect(result.droppedCount).toBe(0);
  });

  it('reduces DNS latency to 1ms when DNS cache is hit', () => {
    const result = runNetworkSimulation(
      { ...DEFAULT_NETWORK_CONFIG, dnsCached: true, seed: 7 },
      1
    );

    expect(result.succeeded).toBe(true);
    expect(result.breakdown.dnsMs).toBe(1);
    expect(result.events[0]?.badge).toBe('CACHE HIT');
  });

  it('returns 502 Bad Gateway when round-robin routes to a down server', () => {
    const result = runNetworkSimulation(
      {
        ...DEFAULT_NETWORK_CONFIG,
        serverAHealthy: false,
        lbStrategy: 'round-robin',
        seed: 1,
      },
      1 // odd requestId targets server-a
    );

    expect(result.succeeded).toBe(false);
    expect(result.httpStatus).toBe(502);
  });

  it('fails over cleanly to Server B when Server A is down under health-failover', () => {
    const result = runNetworkSimulation(
      {
        ...DEFAULT_NETWORK_CONFIG,
        serverAHealthy: false,
        serverBHealthy: true,
        lbStrategy: 'health-failover',
        seed: 1,
      },
      1
    );

    expect(result.succeeded).toBe(true);
    expect(result.httpStatus).toBe(200);
    expect(result.targetServer).toBe('server-b');
  });

  it('returns 503 Service Unavailable when all upstream servers are down', () => {
    const result = runNetworkSimulation(
      {
        ...DEFAULT_NETWORK_CONFIG,
        serverAHealthy: false,
        serverBHealthy: false,
        lbStrategy: 'health-failover',
        seed: 1,
      },
      1
    );

    expect(result.succeeded).toBe(false);
    expect(result.httpStatus).toBe(503);
  });

  it('deterministically drops first TCP SYN and succeeds via retransmission when forceDropSyn is enabled', () => {
    const result = runNetworkSimulation(
      {
        ...DEFAULT_NETWORK_CONFIG,
        packetLossPct: 0,
        forceDropSyn: true,
        seed: 10,
      },
      1
    );

    expect(result.succeeded).toBe(true);
    expect(result.httpStatus).toBe(200);
    expect(result.droppedCount).toBe(1);
    expect(result.retransmitCount).toBe(1);
  });
});
