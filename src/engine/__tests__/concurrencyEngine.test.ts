import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONCURRENCY_CONFIG,
  runConcurrencySimulation,
  runConcurrencyStressTest,
} from '../concurrencyEngine';

describe('concurrencyEngine (Stage 2)', () => {
  it('reproduces Race Condition overselling when lockMode is none', () => {
    const result = runConcurrencySimulation(
      {
        ...DEFAULT_CONCURRENCY_CONFIG,
        initialStock: 2,
        threadCount: 4,
        lockMode: 'none',
      },
      1
    );

    expect(result.deadlocked).toBe(false);
    expect(result.issuedCount).toBe(4);
    expect(result.oversoldCount).toBe(2);
  });

  it('prevents overselling completely when Mutex is enabled', () => {
    const result = runConcurrencySimulation(
      {
        ...DEFAULT_CONCURRENCY_CONFIG,
        initialStock: 2,
        threadCount: 5,
        lockMode: 'mutex',
      },
      2
    );

    expect(result.deadlocked).toBe(false);
    expect(result.issuedCount).toBe(2);
    expect(result.oversoldCount).toBe(0);
    expect(result.rejectedCount).toBe(3);
    expect(result.finalStock).toBe(0);
  });

  it('demonstrates Counting Semaphore (permits=2) still allows race inside a batch', () => {
    const result = runConcurrencySimulation(
      {
        ...DEFAULT_CONCURRENCY_CONFIG,
        initialStock: 1,
        threadCount: 4,
        lockMode: 'semaphore',
        semaphorePermits: 2,
      },
      3
    );

    expect(result.deadlocked).toBe(false);
    expect(result.issuedCount).toBe(2);
    expect(result.oversoldCount).toBe(1);
    expect(result.waitEventsCount).toBeGreaterThan(0);
  });

  it('triggers Circular Wait Deadlock in deadlock-bug mode', () => {
    const result = runConcurrencySimulation(
      {
        ...DEFAULT_CONCURRENCY_CONFIG,
        initialStock: 2,
        threadCount: 3,
        lockMode: 'deadlock-bug',
      },
      4
    );

    expect(result.deadlocked).toBe(true);
    expect(result.issuedCount).toBe(0);
  });

  it('prevents Deadlock and overselling with consistent lock-ordering (A -> B)', () => {
    const result = runConcurrencySimulation(
      {
        ...DEFAULT_CONCURRENCY_CONFIG,
        initialStock: 2,
        threadCount: 4,
        lockMode: 'lock-ordering',
      },
      5
    );

    expect(result.deadlocked).toBe(false);
    expect(result.issuedCount).toBe(2);
    expect(result.oversoldCount).toBe(0);
    expect(result.rejectedCount).toBe(2);
  });

  it('stress test detects non-zero oversold bug rate under lockMode=none and 0% under mutex', () => {
    const noneStress = runConcurrencyStressTest(
      {
        ...DEFAULT_CONCURRENCY_CONFIG,
        initialStock: 2,
        threadCount: 4,
        lockMode: 'none',
      },
      20,
      42
    );
    expect(noneStress.trials).toBe(20);
    expect(noneStress.oversoldRuns).toBeGreaterThan(0);
    expect(noneStress.bugRatePct).toBeGreaterThan(0);

    const mutexStress = runConcurrencyStressTest(
      {
        ...DEFAULT_CONCURRENCY_CONFIG,
        initialStock: 2,
        threadCount: 4,
        lockMode: 'mutex',
      },
      20,
      42
    );
    expect(mutexStress.safeRuns).toBe(20);
    expect(mutexStress.bugRatePct).toBe(0);
  });
});
