import { useCallback, useEffect, useState } from 'react';
import { CACHE_CHALLENGES } from '../data/cacheChallenges';
import { CONCURRENCY_CHALLENGES } from '../data/concurrencyChallenges';
import { DATABASE_CHALLENGES } from '../data/databaseChallenges';
import { INFRA_CHALLENGES } from '../data/infraChallenges';
import { NETWORK_CHALLENGES } from '../data/networkChallenges';
import type { StageId } from '../types/stage';

const STORAGE_KEY = 'click-to-disk:completed-missions:v1';

export const STAGE_MISSION_IDS: Record<StageId, string[]> = {
  'stage-1-network': NETWORK_CHALLENGES.map((c) => c.id),
  'stage-2-concurrency': CONCURRENCY_CHALLENGES.map((c) => c.id),
  'stage-3-cache': CACHE_CHALLENGES.map((c) => c.id),
  'stage-4-database': DATABASE_CHALLENGES.map((c) => c.id),
  'stage-5-infra': INFRA_CHALLENGES.map((c) => c.id),
};

export const TOTAL_MISSIONS_COUNT = Object.values(STAGE_MISSION_IDS).reduce(
  (sum, ids) => sum + ids.length,
  0
);

function loadStoredMissions(): Set<string> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

export function useMissionProgress() {
  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    loadStoredMissions()
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(Array.from(completedIds))
      );
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [completedIds]);

  const markCompleted = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setCompletedIds((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const id of ids) {
        if (!next.has(id)) {
          next.add(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const resetProgress = useCallback(() => {
    setCompletedIds(new Set());
  }, []);

  const isStageComplete = useCallback(
    (stageId: StageId) => {
      const ids = STAGE_MISSION_IDS[stageId];
      return ids.length > 0 && ids.every((id) => completedIds.has(id));
    },
    [completedIds]
  );

  return {
    completedIds,
    totalCompleted: completedIds.size,
    totalMissions: TOTAL_MISSIONS_COUNT,
    markCompleted,
    resetProgress,
    isStageComplete,
  };
}
