import { useCallback, useEffect, useMemo, useState } from 'react';
import { CacheLab } from './components/CacheLab';
import { ConcurrencyLab } from './components/ConcurrencyLab';
import { DatabaseLab } from './components/DatabaseLab';
import { Header } from './components/Header';
import { InfraLab } from './components/InfraLab';
import { InterviewCheatsheetModal } from './components/InterviewCheatsheetModal';
import { NetworkLab } from './components/NetworkLab';
import { STAGES } from './data/stages';
import { useMissionProgress } from './hooks/useMissionProgress';
import type { StageId } from './types/stage';

const VALID_STAGE_IDS = new Set<StageId>(STAGES.map((s) => s.id));

function readStageFromUrl(): StageId {
  try {
    const params = new URLSearchParams(window.location.search);
    const candidate = params.get('stage') as StageId | null;
    if (candidate && VALID_STAGE_IDS.has(candidate)) {
      return candidate;
    }
  } catch {
    // Fallback to default stage
  }
  return 'stage-1-network';
}

export function App() {
  const [activeStageId, setActiveStageId] = useState<StageId>(() =>
    readStageFromUrl()
  );
  const [cheatsheetOpen, setCheatsheetOpen] = useState(false);

  const {
    completedIds,
    totalCompleted,
    totalMissions,
    markCompleted,
    resetProgress,
    isStageComplete,
  } = useMissionProgress();

  const handleSelectStage = useCallback((id: StageId) => {
    setActiveStageId(id);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('stage', id);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history errors in restricted environments
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActiveStageId(readStageFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const activeStage = useMemo(
    () => STAGES.find((s) => s.id === activeStageId) ?? STAGES[0],
    [activeStageId]
  );

  return (
    <div className="app-shell">
      <Header
        stages={STAGES}
        activeStageId={activeStageId}
        totalCompleted={totalCompleted}
        totalMissions={totalMissions}
        isStageComplete={isStageComplete}
        onSelectStage={handleSelectStage}
        onResetProgress={resetProgress}
        onOpenCheatsheet={() => setCheatsheetOpen(true)}
      />

      <main className="main-content">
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
