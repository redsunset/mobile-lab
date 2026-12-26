import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DATABASE_CONFIG,
  runDatabaseSimulation,
} from '../databaseEngine';

describe('databaseEngine (Stage 4)', () => {
  it('B+Tree point lookup finds target key in 2 disk I/Os vs 4 for Full Scan', () => {
    const btree = runDatabaseSimulation(
      { ...DEFAULT_DATABASE_CONFIG, mode: 'btree-point', targetKey: 90 },
      1
    );
    const fullScan = runDatabaseSimulation(
      { ...DEFAULT_DATABASE_CONFIG, mode: 'full-scan', targetKey: 90 },
      2
    );

    expect(btree.matchedKeys).toEqual([90]);
    expect(btree.totalDiskIo).toBe(2);
    expect(fullScan.matchedKeys).toEqual([90]);
    expect(fullScan.totalDiskIo).toBe(4);
    expect(btree.projected1MTableIo).toBeLessThan(fullScan.projected1MTableIo);
  });

  it('B+Tree range scan traverses sibling leaf linked list to collect all keys in range', () => {
    const res = runDatabaseSimulation(
      {
        ...DEFAULT_DATABASE_CONFIG,
        mode: 'btree-range',
        rangeStart: 40,
        rangeEnd: 90,
      },
      3
    );

    expect(res.matchedKeys).toEqual([40, 50, 60, 70, 80, 90]);
    expect(res.visitedNodeIds).toEqual(['root', 'leaf-1', 'leaf-2']);
    expect(res.totalDiskIo).toBe(3);
  });

  it('reproduces Dirty Read under READ UNCOMMITTED and blocks it with MVCC READ COMMITTED', () => {
    const dirty = runDatabaseSimulation(
      { ...DEFAULT_DATABASE_CONFIG, mode: 'tx-dirty-read' },
      4
    );
    const mvcc = runDatabaseSimulation(
      { ...DEFAULT_DATABASE_CONFIG, mode: 'tx-mvcc-safe' },
      5
    );

    expect(dirty.dirtyReadOccurred).toBe(true);
    expect(mvcc.dirtyReadOccurred).toBe(false);
  });

  it('dynamic B+Tree INSERT splits overflowing leaf and promotes separator key to root', () => {
    const res = runDatabaseSimulation(
      {
        ...DEFAULT_DATABASE_CONFIG,
        mode: 'btree-insert',
        insertedKeys: [25, 35],
      },
      6
    );

    const root = res.treeNodes.find((n) => n.level === 'root');
    const leaves = res.treeNodes.filter((n) => n.level === 'leaf');

    expect(res.splitCount).toBe(1);
    expect(leaves.length).toBe(4);
    expect(root?.keys).toEqual([25, 40, 70]);
    expect(leaves[0].keys).toEqual([10, 20]);
    expect(leaves[1].keys).toEqual([25, 35]);
  });
});
