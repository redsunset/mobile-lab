import { useCallback, useEffect, useState } from 'react';
import { INFRA_CHALLENGES } from '../data/infraChallenges';
import {
  DEFAULT_INFRA_CONFIG,
  runInfraSimulation,
} from '../engine/infraEngine';
import type {
  CircuitState,
  InfraScenarioMode,
  InfraSimConfig,
  InfraSimResult,
} from '../types/infra';

const INFRA_MODES: Array<{
  id: InfraScenarioMode;
  title: string;
  subtitle: string;
}> = [
  { id: 'rate-limiter', title: 'Token Bucket (429)', subtitle: '입구 트래픽 속도 제한' },
  { id: 'no-circuit-breaker', title: '연쇄 장애 (CB 없음)', subtitle: '타임아웃 누적으로 스레드 고갈' },
  { id: 'circuit-breaker', title: 'Circuit Breaker 복구', subtitle: 'CLOSED → OPEN → HALF-OPEN' },
  { id: 'autoscaling', title: '오토스케일링 (HPA)', subtitle: 'CPU 임계치 기반 Scale-out/in' },
];

const CIRCUIT_STATES: CircuitState[] = ['CLOSED', 'OPEN', 'HALF-OPEN'];

export function InfraLab() {
  const [config, setConfig] = useState<InfraSimConfig>(DEFAULT_INFRA_CONFIG);
  const [runCounter, setRunCounter] = useState(1);
  const [result, setResult] = useState<InfraSimResult>(() =>
    runInfraSimulation(DEFAULT_INFRA_CONFIG, 1)
  );
  const [currentIndex, setCurrentIndex] = useState<number>(
    () => result.events.length - 1
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [completedMissions, setCompletedMissions] = useState<Set<string>>(
    () => new Set()
  );

  const evaluateMissions = useCallback(
    (nextResult: InfraSimResult, usedConfig: InfraSimConfig) => {
      setCompletedMissions((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const m of INFRA_CHALLENGES) {
          if (!next.has(m.id) && m.check(nextResult, usedConfig)) {
            next.add(m.id);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    []
  );

  const runWithConfig = useCallback(
    (nextConfig: InfraSimConfig) => {
      setConfig(nextConfig);
      const nextRunId = runCounter + 1;
      setRunCounter(nextRunId);
      const nextResult = runInfraSimulation(nextConfig, nextRunId);
      setResult(nextResult);
      setCurrentIndex(0);
      setIsPlaying(true);
      evaluateMissions(nextResult, nextConfig);
    },
    [evaluateMissions, runCounter]
  );

  const handleRun = useCallback(() => {
    runWithConfig(config);
  }, [config, runWithConfig]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(() => {
      setCurrentIndex((prev) => {
        if (prev + 1 >= result.events.length) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 520);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentIndex, result.events.length]);

  const activeEvent = result.events[currentIndex] ?? result.events[0] ?? null;
  const isDanger = result.config.mode === 'no-circuit-breaker';

  return (
    <div className="workspace-grid">
      <div className="column-stack">
        {/* Live SRE Visualizer */}
        <section className="panel" aria-label="SRE 트래픽 제어 및 장애 방어 시뮬레이터">
          <div className="panel-header">
            <h2 className="panel-title">트래픽 제어 & SRE 상태 모니터</h2>
            <button
              id="infra-quick-run"
              type="button"
              className="btn btn-primary btn-compact"
              onClick={handleRun}
            >
              시뮬레이션 실행
            </button>
          </div>

          <div className="preset-bar" aria-label="원탭 SRE 시나리오 프리셋">
            {INFRA_MODES.map((m) => (
              <button
                key={m.id}
                id={`infra-preset-${m.id}`}
                type="button"
                className={`preset-chip ${
                  config.mode === m.id ? 'preset-active' : ''
                }`}
                onClick={() => runWithConfig({ ...config, mode: m.id })}
              >
                {m.title}
              </button>
            ))}
          </div>

          {/* Summary Metrics */}
          <div className="memory-grid">
            <div className="memory-card">
              <span className="memory-label">정상 처리</span>
              <span className="memory-value">{result.allowedCount}건</span>
            </div>
            <div className="memory-card">
              <span className="memory-label">429 / Fast Fail</span>
              <span className="memory-value">
                {result.rateLimitedCount + result.fastFailedCount}건
              </span>
            </div>
            <div
              className={`memory-card ${
                result.timeoutCount >= 5 ? 'memory-danger' : ''
              }`}
            >
              <span className="memory-label">타임아웃/실패</span>
              <span className="memory-value">{result.timeoutCount}건</span>
            </div>
            <div
              className={`memory-card ${isDanger ? 'memory-danger' : ''}`}
            >
              <span className="memory-label">평균 응답시간</span>
              <span className="memory-value">{result.avgLatencyMs}ms</span>
            </div>
          </div>

          {/* Mode-Specific Live Visual Widget */}
          <div className="infra-visual-box">
            {result.config.mode === 'rate-limiter' && (
              <div>
                <div className="cache-slots-header">
                  <span>
                    Token Bucket 잔량 ({activeEvent?.tokensLeft ?? 0} /{' '}
                    {result.config.bucketCapacity})
                  </span>
                  <span className="panel-meta">매 3요청마다 +1 충전</span>
                </div>
                <div className="token-dots">
                  {Array.from({ length: result.config.bucketCapacity }).map(
                    (_, i) => {
                      const filled = i < (activeEvent?.tokensLeft ?? 0);
                      return (
                        <div
                          key={i}
                          className={`token-pill ${filled ? 'filled' : 'empty'}`}
                        >
                          {filled ? 'TOKEN' : 'EMPTY'}
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            )}

            {(result.config.mode === 'circuit-breaker' ||
              result.config.mode === 'no-circuit-breaker') && (
              <div>
                <div className="cache-slots-header">
                  <span>Circuit Breaker 상태 머신</span>
                  <span className="panel-meta">
                    현재: {activeEvent?.circuitState ?? 'CLOSED'}
                  </span>
                </div>
                <div className="cb-state-row">
                  {CIRCUIT_STATES.map((st) => {
                    const isActive = activeEvent?.circuitState === st;
                    return (
                      <div
                        key={st}
                        className={`cb-node ${isActive ? 'active' : ''} ${
                          st === 'OPEN' && isActive ? 'cb-open' : ''
                        }`}
                      >
                        {st}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {result.config.mode === 'autoscaling' && (
              <div>
                <div className="cache-slots-header">
                  <span>
                    활성 서버 파드 ({activeEvent?.instances ?? 2}대 · CPU{' '}
                    {activeEvent?.cpuPct ?? 38}%)
                  </span>
                  <span className="panel-meta">HPA 임계치: CPU 70%</span>
                </div>
                <div className="pod-grid">
                  {Array.from({ length: 6 }).map((_, idx) => {
                    const active = idx < (activeEvent?.instances ?? 2);
                    const hot = active && (activeEvent?.cpuPct ?? 0) >= 80;
                    return (
                      <div
                        key={idx}
                        className={`pod-card ${active ? 'active' : ''} ${
                          hot ? 'hot' : ''
                        }`}
                      >
                        <span className="pod-name">pod-{idx + 1}</span>
                        <span className="pod-status">
                          {active ? (hot ? '과부하' : 'RUNNING') : '대기'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="playback-bar">
            <div className="btn-row">
              <button
                id="infra-step-prev"
                type="button"
                className="btn btn-compact"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentIndex((prev) => Math.max(0, prev - 1));
                }}
                disabled={currentIndex <= 0}
              >
                이전 단계
              </button>
              <button
                id="infra-play-pause"
                type="button"
                className="btn btn-compact"
                onClick={() => {
                  if (isPlaying) {
                    setIsPlaying(false);
                    return;
                  }
                  if (currentIndex >= result.events.length - 1) {
                    setCurrentIndex(0);
                  }
                  setIsPlaying(true);
                }}
              >
                {isPlaying ? '일시정지' : '다시 재생'}
              </button>
              <button
                id="infra-step-next"
                type="button"
                className="btn btn-compact"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentIndex((prev) =>
                    Math.min(result.events.length - 1, prev + 1)
                  );
                }}
                disabled={currentIndex >= result.events.length - 1}
              >
                다음 단계
              </button>
            </div>
            <span className="playback-status">
              단계 {currentIndex + 1} / {result.events.length}
            </span>
          </div>

          <div className={`result-banner ${isDanger ? 'error' : 'success'}`}>
            <span>{result.summary}</span>
            <span className="status-code-pill">
              {isDanger ? 'CASCADE FAIL' : 'PROTECTED'}
            </span>
          </div>
        </section>

        {/* Timeline & CS Inspector */}
        <section className="panel" aria-label="SRE 이벤트 타임라인 및 해설">
          <div className="panel-header">
            <h2 className="panel-title">트래픽 · 장애 대응 타임라인</h2>
            <span className="panel-meta">단계를 탭해 상세 확인</span>
          </div>

          <div className="timeline-list">
            {result.events.map((ev) => {
              const isSelected = ev.index === currentIndex;
              const isFuture = ev.index > currentIndex;
              const tagClass =
                ev.phase === 'FAIL'
                  ? 'phase-ERROR'
                  : ev.phase === 'LIMIT' || ev.phase === 'OPEN'
                    ? 'phase-HTTP'
                    : ev.phase === 'SCALE'
                      ? 'phase-DNS'
                      : 'phase-TLS';

              return (
                <button
                  key={ev.id}
                  id={`infra-row-${ev.index}`}
                  type="button"
                  className={`timeline-row ${isSelected ? 'selected' : ''} ${
                    isFuture ? 'future' : ''
                  }`}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentIndex(ev.index);
                  }}
                >
                  <span className="timeline-left">
                    <span className={`phase-tag ${tagClass}`}>{ev.badge}</span>
                    <span className="timeline-label">{ev.label}</span>
                  </span>
                  <span className="timeline-right">
                    <span>{ev.latencyMs}ms</span>
                  </span>
                </button>
              );
            })}
          </div>

          {activeEvent && (
            <div className="inspector-box">
              <h3 className="inspector-heading">
                #{activeEvent.step} · {activeEvent.label}
              </h3>
              <p className="inspector-explain">{activeEvent.explanation}</p>
              <div className="cs-tip">
                <strong>인프라 · SRE 핵심 포인트:</strong> {activeEvent.csTip}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Controls & Missions */}
      <div className="column-stack">
        <section className="panel" aria-label="SRE 파라미터 조작">
          <div className="panel-header">
            <h2 className="panel-title">인프라 방어 설정</h2>
            <button
              id="infra-reset-btn"
              type="button"
              className="btn btn-compact"
              onClick={() => setConfig(DEFAULT_INFRA_CONFIG)}
            >
              기본값
            </button>
          </div>

          <div className="control-group">
            <div className="field-block">
              <span className="field-label">실험 모드</span>
              <div className="mode-list" role="radiogroup" aria-label="SRE 실험 모드">
                {INFRA_MODES.map((m) => (
                  <button
                    key={m.id}
                    id={`infra-mode-${m.id}`}
                    type="button"
                    role="radio"
                    aria-checked={config.mode === m.id}
                    className={`toggle-btn ${
                      config.mode === m.id ? 'is-on' : ''
                    }`}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, mode: m.id }))
                    }
                  >
                    <span className="toggle-title">{m.title}</span>
                    <span className="toggle-state">{m.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>

            {config.mode === 'rate-limiter' && (
              <>
                <div className="field-block">
                  <div className="field-top">
                    <label htmlFor="slider-bucket" className="field-label">
                      버킷 용량 (Bucket Capacity)
                    </label>
                    <span className="field-value">
                      {config.bucketCapacity} 토큰
                    </span>
                  </div>
                  <input
                    id="slider-bucket"
                    className="range-input"
                    type="range"
                    min={2}
                    max={8}
                    step={1}
                    value={config.bucketCapacity}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        bucketCapacity: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div className="field-block">
                  <div className="field-top">
                    <label htmlFor="slider-burst" className="field-label">
                      순간 유입 요청 수 (Burst)
                    </label>
                    <span className="field-value">
                      {config.burstRequests}건
                    </span>
                  </div>
                  <input
                    id="slider-burst"
                    className="range-input"
                    type="range"
                    min={6}
                    max={14}
                    step={1}
                    value={config.burstRequests}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        burstRequests: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </>
            )}

            {config.mode === 'circuit-breaker' && (
              <div className="field-block">
                <div className="field-top">
                  <label htmlFor="slider-cb-threshold" className="field-label">
                    차단 임계치 (연속 실패 횟수)
                  </label>
                  <span className="field-value">
                    {config.failureThreshold}회
                  </span>
                </div>
                <input
                  id="slider-cb-threshold"
                  className="range-input"
                  type="range"
                  min={2}
                  max={4}
                  step={1}
                  value={config.failureThreshold}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      failureThreshold: Number(e.target.value),
                    }))
                  }
                />
              </div>
            )}
          </div>
        </section>

        <section className="panel" aria-label="Stage 5 실전 SRE 미션">
          <div className="panel-header">
            <h2 className="panel-title">실전 SRE 미션</h2>
            <span className="panel-meta">
              {completedMissions.size} / {INFRA_CHALLENGES.length} 완료
            </span>
          </div>

          <div className="challenge-list">
            {INFRA_CHALLENGES.map((challenge) => {
              const done = completedMissions.has(challenge.id);
              return (
                <div
                  key={challenge.id}
                  className={`challenge-item ${done ? 'completed' : ''}`}
                >
                  <div className="challenge-top">
                    <span className="challenge-title">{challenge.title}</span>
                    <span className="challenge-badge">
                      {done ? '완료' : '진행 전'}
                    </span>
                  </div>
                  <p className="challenge-goal">{challenge.goal}</p>
                  {!done && (
                    <p className="challenge-hint">힌트: {challenge.hint}</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
