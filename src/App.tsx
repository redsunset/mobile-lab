import { useCallback, useEffect, useMemo, useState } from 'react';
import { CacheLab } from './components/CacheLab';
import { ConcurrencyLab } from './components/ConcurrencyLab';
import { DatabaseLab } from './components/DatabaseLab';
import { Header } from './components/Header';
import { HubHome } from './components/HubHome';
import { InfraLab } from './components/InfraLab';
import { InterviewCheatsheetModal } from './components/InterviewCheatsheetModal';
import { NetworkLab } from './components/NetworkLab';
import { LABS, type LabId } from './data/labs';
import { STAGES } from './data/stages';
import { useMissionProgress } from './hooks/useMissionProgress';
import type { StageId } from './types/stage';

const VALID_STAGE_IDS = new Set<StageId>(STAGES.map((s) => s.id));
const VALID_LAB_IDS = new Set<LabId>(
  LABS.filter((l) => l.status === 'available').map((l) => l.id)
);

interface RouteState {
  labId: LabId | null;
  stageId: StageId;
}

function readRouteFromUrl(): RouteState {
  try {
    const params = new URLSearchParams(window.location.search);
    const labParam = params.get('lab') as LabId | null;
    const stageParam = params.get('stage') as StageId | null;
    const validStage: StageId =
      stageParam && VALID_STAGE_IDS.has(stageParam)
        ? stageParam
        : 'stage-1-network';

    if (labParam && VALID_LAB_IDS.has(labParam)) {
      return { labId: labParam, stageId: validStage };
    }
    // Backwards compatibility: ?stage=... without ?lab opens Click to Disk directly
    if (stageParam && VALID_STAGE_IDS.has(stageParam)) {
      return { labId: 'click-to-disk', stageId: validStage };
    }
  } catch {
    // Fallback to hub home
  }
  return { labId: null, stageId: 'stage-1-network' };
}

function syncUrl(labId: LabId | null, stageId: StageId) {
  try {
    const url = new URL(window.location.href);
    if (labId === null) {
      url.searchParams.delete('lab');
      url.searchParams.delete('stage');
    } else {
      url.searchParams.set('lab', labId);
      url.searchParams.set('stage', stageId);
    }
    window.history.pushState({}, '', url.toString());
  } catch {
    // Ignore history errors in restricted environments
  }
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() => readRouteFromUrl());
  const [cheatsheetOpen, setCheatsheetOpen] = useState(false);

  const {
    completedIds,
    totalCompleted,
    totalMissions,
    markCompleted,
    resetProgress,
    isStageComplete,
  } = useMissionProgress();

  const handleGoHome = useCallback(() => {
    setRoute((prev) => ({ ...prev, labId: null }));
    syncUrl(null, route.stageId);
  }, [route.stageId]);

  const handleEnterLab = useCallback(
    (labId: LabId) => {
      setRoute((prev) => {
        syncUrl(labId, prev.stageId);
        return { ...prev, labId };
      });
    },
    []
  );

  const handleSelectStage = useCallback((stageId: StageId) => {
    setRoute((prev) => {
      const nextLab = prev.labId ?? 'click-to-disk';
      syncUrl(nextLab, stageId);
      return { labId: nextLab, stageId };
    });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(readRouteFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const activeStage = useMemo(
    () => STAGES.find((s) => s.id === route.stageId) ?? STAGES[0],
    [route.stageId]
  );

  return (
    <div className="app-shell">
      <Header
        activeLabId={route.labId}
        stages={STAGES}
        activeStageId={route.stageId}
        totalCompleted={totalCompleted}
        totalMissions={totalMissions}
        isStageComplete={isStageComplete}
        onGoHome={handleGoHome}
        onSelectStage={handleSelectStage}
        onResetProgress={resetProgress}
        onOpenCheatsheet={() => setCheatsheetOpen(true)}
      />

      <main className="main-content">
        {route.labId === null ? (
          <HubHome
            labs={LABS}
            clickToDiskCompleted={totalCompleted}
            clickToDiskTotal={totalMissions}
            onEnterLab={handleEnterLab}
            onOpenCheatsheet={() => setCheatsheetOpen(true)}
          />
        ) : (
          <>
            <div className="stage-intro">
              <h1 className="stage-heading">{activeStage.title}</h1>
              <p className="stage-desc">{activeStage.summary}</p>
            </div>

            {activeStage.id === 'stage-1-network' && (
              <NetworkLab
                completedIds={completedIds}
                onCompleteMissions={markCompleted}
              />
            )}
            {activeStage.id === 'stage-2-concurrency' && (
              <ConcurrencyLab
                completedIds={completedIds}
                onCompleteMissions={markCompleted}
              />
            )}
            {activeStage.id === 'stage-3-cache' && (
              <CacheLab
                completedIds={completedIds}
                onCompleteMissions={markCompleted}
              />
            )}
            {activeStage.id === 'stage-4-database' && (
              <DatabaseLab
                completedIds={completedIds}
                onCompleteMissions={markCompleted}
              />
            )}
            {activeStage.id === 'stage-5-infra' && (
              <InfraLab
                completedIds={completedIds}
                onCompleteMissions={markCompleted}
              />
            )}
          </>
        )}
      </main>

      {cheatsheetOpen && (
        <InterviewCheatsheetModal
          totalCompleted={totalCompleted}
          totalMissions={totalMissions}
          onClose={() => setCheatsheetOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
