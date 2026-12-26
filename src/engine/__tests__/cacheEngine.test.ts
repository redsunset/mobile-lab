import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CACHE_CONFIG,
  PRESET_SEQUENCES,
  runCacheSimulation,
} from '../cacheEngine';

describe('cacheEngine (Stage 3)', () => {
  it('LRU achieves higher hit rate than FIFO on recency-heavy sequence', () => {
    const lru = runCacheSimulation(
      {
        ...DEFAULT_CACHE_CONFIG,
        mode: 'eviction',
        policy: 'lru',
        capacity: 3,
        sequence: PRESET_SEQUENCES.recency,
      },
      1
    );
    const fifo = runCacheSimulation(
      {
        ...DEFAULT_CACHE_CONFIG,
        mode: 'eviction',
        policy: 'fifo',
        capacity: 3,
        sequence: PRESET_SEQUENCES.recency,
      },
      2
    );

    expect(lru.hits).toBeGreaterThan(fifo.hits);
    expect(lru.evictions).toBeGreaterThan(0);
  });

  it('LFU protects frequently accessed hot key against one-off scan pollution', () => {
    const lfu = runCacheSimulation(
      {
        ...DEFAULT_CACHE_CONFIG,
        mode: 'eviction',
        policy: 'lfu',
        capacity: 3,
        sequence: PRESET_SEQUENCES.scanPollution,
      },
      3
    );
    const lru = runCacheSimulation(
      {
        ...DEFAULT_CACHE_CONFIG,
        mode: 'eviction',
        policy: 'lru',
        capacity: 3,
        sequence: PRESET_SEQUENCES.scanPollution,
      },
      4
    );

    // Final request CPN-A should HIT under LFU but MISS under LRU
    expect(lfu.events[lfu.events.length - 1]?.outcome).toBe('HIT');
    expect(lru.events[lru.events.length - 1]?.outcome).toBe('EVICT');
    expect(lfu.hits).toBeGreaterThan(lru.hits);
  });

  it('reproduces Cache Stampede DB spike when unprotected', () => {
    const res = runCacheSimulation(
      {
        ...DEFAULT_CACHE_CONFIG,
        mode: 'stampede-bug',
        stampedeConcurrency: 8,
      },
      5
    );

    expect(res.dbQueries).toBe(8);
    expect(res.coalescedCount).toBe(0);
  });

  it('reduces DB queries to 1 via Singleflight request coalescing', () => {
    const res = runCacheSimulation(
      {
        ...DEFAULT_CACHE_CONFIG,
        mode: 'stampede-protected',
        stampedeConcurrency: 8,
      },
      6
    );

    expect(res.dbQueries).toBe(1);
    expect(res.coalescedCount).toBe(7);
    expect(res.avgLatencyMs).toBeLessThan(20);
  });
});
