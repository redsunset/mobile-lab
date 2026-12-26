import { useCallback, useEffect, useRef, useState } from 'react';
import { NETWORK_CHALLENGES } from '../data/networkChallenges';
import {
  DEFAULT_NETWORK_CONFIG,
  runNetworkSimulation,
} from '../engine/networkEngine';
import type { NetworkSimConfig, NetworkSimResult } from '../types/network';
import { ControlPanel } from './ControlPanel';
import { LatencyBreakdown } from './LatencyBreakdown';
import { MissionPanel } from './MissionPanel';
import { NetworkCanvas } from './NetworkCanvas';
import { PacketInspector } from './PacketInspector';
import { PlaybackBar } from './PlaybackBar';

const HOP_ANIMATION_MS = 680;

interface NetworkLabProps {
  completedIds: Set<string>;
  onCompleteMissions: (ids: string[]) => void;
}

export function NetworkLab({
  completedIds,
  onCompleteMissions,
}: NetworkLabProps) {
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

      const newlyCompleted = NETWORK_CHALLENGES.filter((c) =>
        c.check(nextResult, nextConfig)
      ).map((c) => c.id);
      onCompleteMissions(newlyCompleted);
    },
    [onCompleteMissions]
  );

  const handleSendRequest = useCallback(() => {
    runWithConfig(config);
  }, [config, runWithConfig]);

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

  const activeEvent =
    simResult.events[currentStepIndex] ?? simResult.events[0] ?? null;

  return (
    <div className="workspace-grid">
      <div className="column-stack">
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
                runWithConfig({ ...DEFAULT_NETWORK_CONFIG, dnsCached: true })
              }
            >
              DNS 캐시 HIT
            </button>
            <button
              id="preset-syn-drop"
              type="button"
              className="preset-chip"
              onClick={() =>
                runWithConfig({ ...DEFAULT_NETWORK_CONFIG, forceDropSyn: true })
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

          <PlaybackBar
            idPrefix="net"
            currentIndex={currentStepIndex}
            totalSteps={simResult.events.length}
            isPlaying={isPlaying}
            onPrev={() => {
              setIsPlaying(false);
              setProgressRatio(1);
              setCurrentStepIndex((prev) => {
                const next = Math.max(0, prev - 1);
                setSelectedIndex(next);
                return next;
              });
            }}
            onTogglePlay={() => {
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
            }}
            onNext={() => {
              setIsPlaying(false);
              setProgressRatio(1);
              setCurrentStepIndex((prev) => {
                const next = Math.min(simResult.events.length - 1, prev + 1);
                setSelectedIndex(next);
                return next;
              });
            }}
          />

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
          onSelectEvent={(index) => {
            setIsPlaying(false);
            setCurrentStepIndex(index);
            setSelectedIndex(index);
            setProgressRatio(1);
          }}
        />
      </div>

      <div className="column-stack">
        <ControlPanel
          config={config}
          isPlaying={isPlaying}
          onChange={setConfig}
          onSendRequest={handleSendRequest}
          onResetDefaults={() => setConfig(DEFAULT_NETWORK_CONFIG)}
        />

        <MissionPanel
          title="실전 디버깅 미션"
          missions={NETWORK_CHALLENGES}
          completedIds={completedIds}
        />
      </div>
    </div>
  );
}
