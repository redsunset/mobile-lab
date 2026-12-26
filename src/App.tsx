import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CacheLab } from './components/CacheLab';
import { ChallengeBar } from './components/ChallengeBar';
import { ConcurrencyLab } from './components/ConcurrencyLab';
import { ControlPanel } from './components/ControlPanel';
import { DatabaseLab } from './components/DatabaseLab';
import { Header } from './components/Header';
import { LatencyBreakdown } from './components/LatencyBreakdown';
import { NetworkCanvas } from './components/NetworkCanvas';
import { PacketInspector } from './components/PacketInspector';
import { NETWORK_CHALLENGES } from './data/networkChallenges';
import { STAGES } from './data/stages';
import {
  DEFAULT_NETWORK_CONFIG,
  runNetworkSimulation,
} from './engine/networkEngine';
import type { NetworkSimConfig, NetworkSimResult } from './types/network';
import type { StageId } from './types/stage';

const HOP_ANIMATION_MS = 680;

export function App() {
  const [activeStageId, setActiveStageId] = useState<StageId>('stage-1-network');
  const [config, setConfig] = useState<NetworkSimConfig>(DEFAULT_NETWORK_CONFIG);
  const requestCounterRef = useRef(1);

  const [simResult, setSimResult] = useState<NetworkSimResult>(() =>
    runNetworkSimulation(DEFAULT_NETWORK_CONFIG, 1)
  );
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(
    () => simResult.events.length - 1
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [progressRatio, setProgressRatio] = useState<number>(1);
  const [completedMissions, setCompletedMissions] = useState<Set<string>>(
    () => new Set()
  );

  const activeStage = useMemo(
    () => STAGES.find((s) => s.id === activeStageId) ?? STAGES[0],
    [activeStageId]
  );

  const evaluateChallenges = useCallback(
    (result: NetworkSimResult, usedConfig: NetworkSimConfig) => {
      setCompletedMissions((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const challenge of NETWORK_CHALLENGES) {
          if (!next.has(challenge.id) && challenge.check(result, usedConfig)) {
            next.add(challenge.id);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    []
  );

  const runWithConfig = useCallback(
    (nextConfig: NetworkSimConfig) => {
      setConfig(nextConfig);
      requestCounterRef.current += 1;
      const nextResult = runNetworkSimulation(
        nextConfig,
        requestCounterRef.current
      );
      setSimResult(nextResult);
      setCurrentStepIndex(0);
      setSelectedIndex(0);
      setProgressRatio(0);
      setIsPlaying(true);
      evaluateChallenges(nextResult, nextConfig);
    },
    [evaluateChallenges]
  );

  const handleSendRequest = useCallback(() => {
    runWithConfig(config);
  }, [config, runWithConfig]);

  const handleResetDefaults = useCallback(() => {
    setConfig(DEFAULT_NETWORK_CONFIG);
  }, []);

  // Animate packet hops smoothly during playback
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / HOP_ANIMATION_MS);
      setProgressRatio(ratio);

      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setCurrentStepIndex((prev) => {
          const next = prev + 1;
          if (next >= simResult.events.length) {
            setIsPlaying(false);
            return prev;
          }
          setSelectedIndex(next);
          setProgressRatio(0);
          return next;
        });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, currentStepIndex, simResult.events.length]);

  const handleStepPrev = () => {
    setIsPlaying(false);
    setProgressRatio(1);
    setCurrentStepIndex((prev) => {
      const next = Math.max(0, prev - 1);
      setSelectedIndex(next);
      return next;
    });
  };

  const handleStepNext = () => {
    setIsPlaying(false);
    setProgressRatio(1);
    setCurrentStepIndex((prev) => {
      const next = Math.min(simResult.events.length - 1, prev + 1);
      setSelectedIndex(next);
      return next;
    });
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentStepIndex >= simResult.events.length - 1) {
      setCurrentStepIndex(0);
      setSelectedIndex(0);
      setProgressRatio(0);
    }
    setIsPlaying(true);
  };

  const handleSelectTimelineEvent = (index: number) => {
    setIsPlaying(false);
    setCurrentStepIndex(index);
    setSelectedIndex(index);
    setProgressRatio(1);
  };

  const activeEvent =
    simResult.events[currentStepIndex] ?? simResult.events[0] ?? null;

  return (
    <div className="app-shell">
      <Header
        stages={STAGES}
        activeStageId={activeStageId}
        onSelectStage={setActiveStageId}
      />

      <main className="main-content">
        <div className="stage-intro">
          <h1 className="stage-heading">{activeStage.title}</h1>
          <p className="stage-desc">{activeStage.summary}</p>
        </div>

        {activeStage.id === 'stage-1-network' ? (
          <div className="workspace-grid">
            <div className="column-stack">
              {/* Topology & Playback */}
              <section className="panel" aria-label="패킷 흐름 시뮬레이터">
                <div className="panel-header">
                  <h2 className="panel-title">실시간 패킷 흐름</h2>
                  <button
                    id="btn-quick-send-request"
                    type="button"
                    className="btn btn-primary btn-compact"
                    onClick={handleSendRequest}
                  >
                    요청 보내기
                  </button>
                </div>

                <div className="preset-bar" aria-label="원탭 시나리오 프리셋">
                  <button
                    id="preset-normal"
                    type="button"
                    className="preset-chip"
                    onClick={() => runWithConfig({ ...DEFAULT_NETWORK_CONFIG })}
                  >
                    정상 HTTPS
                  </button>
                  <button
                    id="preset-dns-cache"
                    type="button"
                    className="preset-chip"
                    onClick={() =>
                      runWithConfig({
                        ...DEFAULT_NETWORK_CONFIG,
                        dnsCached: true,
                      })
                    }
                  >
                    DNS 캐시 HIT
                  </button>
                  <button
                    id="preset-syn-drop"
                    type="button"
                    className="preset-chip"
                    onClick={() =>
                      runWithConfig({
                        ...DEFAULT_NETWORK_CONFIG,
                        forceDropSyn: true,
                      })
                    }
                  >
                    SYN 강제 드롭
                  </button>
                  <button
                    id="preset-server-down-502"
                    type="button"
                    className="preset-chip"
                    onClick={() => {
                      requestCounterRef.current =
                        requestCounterRef.current % 2 === 0
                          ? requestCounterRef.current
                          : requestCounterRef.current + 1;
                      runWithConfig({
                        ...DEFAULT_NETWORK_CONFIG,
                        serverAHealthy: false,
                        serverBHealthy: true,
                        lbStrategy: 'round-robin',
                      });
                    }}
                  >
                    서버 A 장애 (502)
                  </button>
                  <button
                    id="preset-failover-200"
                    type="button"
                    className="preset-chip"
                    onClick={() =>
                      runWithConfig({
                        ...DEFAULT_NETWORK_CONFIG,
                        serverAHealthy: false,
                        serverBHealthy: true,
                        lbStrategy: 'health-failover',
                      })
                    }
                  >
                    페일오버 복구 (200)
                  </button>
                </div>

                <NetworkCanvas
                  config={config}
                  activeEvent={activeEvent}
                  progressRatio={progressRatio}
                />

                <div className="playback-bar">
                  <div className="btn-row">
                    <button
                      id="btn-step-prev"
                      type="button"
                      className="btn btn-compact"
                      onClick={handleStepPrev}
                      disabled={currentStepIndex <= 0}
                    >
                      이전 단계
                    </button>
                    <button
                      id="btn-play-pause"
                      type="button"
                      className="btn btn-compact"
                      onClick={handleTogglePlay}
                    >
                      {isPlaying ? '일시정지' : '다시 재생'}
                    </button>
                    <button
                      id="btn-step-next"
                      type="button"
                      className="btn btn-compact"
                      onClick={handleStepNext}
                      disabled={currentStepIndex >= simResult.events.length - 1}
                    >
                      다음 단계
                    </button>
                  </div>

                  <span className="playback-status">
                    단계 {currentStepIndex + 1} / {simResult.events.length}
                  </span>
                </div>

                <div
                  className={`result-banner ${
                    simResult.succeeded ? 'success' : 'error'
                  }`}
                >
                  <span>{simResult.summary}</span>
                  <span className="status-code-pill">
                    {simResult.httpStatus ?? 'TIMEOUT'}
                  </span>
                </div>
              </section>

              <LatencyBreakdown breakdown={simResult.breakdown} />

              <PacketInspector
                events={simResult.events}
                currentStepIndex={currentStepIndex}
                selectedIndex={selectedIndex}
                onSelectEvent={handleSelectTimelineEvent}
              />
            </div>

            <div className="column-stack">
              <ControlPanel
                config={config}
                isPlaying={isPlaying}
                onChange={setConfig}
                onSendRequest={handleSendRequest}
                onResetDefaults={handleResetDefaults}
              />

              <ChallengeBar
                challenges={NETWORK_CHALLENGES}
                completedIds={completedMissions}
              />
            </div>
          </div>
        ) : activeStage.id === 'stage-2-concurrency' ? (
          <ConcurrencyLab />
        ) : activeStage.id === 'stage-3-cache' ? (
          <CacheLab />
        ) : activeStage.id === 'stage-4-database' ? (
          <DatabaseLab />
        ) : (
          <section className="panel roadmap-panel">
            <div className="roadmap-meta">{activeStage.domain} · 준비 중</div>
            <h2 className="panel-title">다음 시리즈로 연결될 랩입니다</h2>
            <p className="roadmap-note">
              Stage 1에서 로드밸런서를 통과해 App Server에 도착한 요청이 바로 이
              단계로 이어집니다. Stage 1을 다듬은 뒤 차례대로 구현할 예정입니다.
            </p>
            <button
              id="btn-back-to-stage-1"
              type="button"
              className="btn btn-primary"
              onClick={() => setActiveStageId('stage-1-network')}
            >
              Stage 1 · 네트워크 입구로 돌아가기
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
