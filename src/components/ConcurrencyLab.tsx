import { useCallback, useEffect, useState } from 'react';
import { CONCURRENCY_CHALLENGES } from '../data/concurrencyChallenges';
import {
  DEFAULT_CONCURRENCY_CONFIG,
  runConcurrencySimulation,
  runConcurrencyStressTest,
} from '../engine/concurrencyEngine';
import type {
  ConcurrencySimConfig,
  ConcurrencySimResult,
  ConcurrencyStressSummary,
  LockMode,
  ThreadActionType,
} from '../types/concurrency';

const LOCK_MODES: Array<{
  id: LockMode;
  title: string;
  subtitle: string;
}> = [
  { id: 'none', title: '락 없음', subtitle: 'Race Condition 재현' },
  { id: 'mutex', title: 'Mutex (상호 배제)', subtitle: '1개씩 안전하게 진입' },
  { id: 'semaphore', title: 'Semaphore (허용 2)', subtitle: '동시 2개 슬롯 제한' },
  { id: 'deadlock-bug', title: 'Deadlock 버그', subtitle: 'A→B vs B→A 순환 대기' },
  { id: 'lock-ordering', title: '락 순서 통일', subtitle: '항상 A→B로 데드락 예방' },
];

const ACTION_CLASS: Record<ThreadActionType, string> = {
  LOCK_ACQUIRE: 'chip-lock',
  LOCK_WAIT: 'chip-wait',
  READ: 'chip-read',
  WRITE: 'chip-write',
  LOCK_RELEASE: 'chip-release',
  SUCCESS: 'chip-success',
  REJECTED: 'chip-neutral',
  DEADLOCK: 'chip-error',
};

export function ConcurrencyLab() {
  const [config, setConfig] = useState<ConcurrencySimConfig>(
    DEFAULT_CONCURRENCY_CONFIG
  );
  const [runCounter, setRunCounter] = useState(1);
  const [result, setResult] = useState<ConcurrencySimResult>(() =>
    runConcurrencySimulation(DEFAULT_CONCURRENCY_CONFIG, 1)
  );
  const [stressSummary, setStressSummary] =
    useState<ConcurrencyStressSummary | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(
    () => result.events.length - 1
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [completedMissions, setCompletedMissions] = useState<Set<string>>(
    () => new Set()
  );

  const evaluateMissions = useCallback(
    (nextResult: ConcurrencySimResult, usedConfig: ConcurrencySimConfig) => {
      setCompletedMissions((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const m of CONCURRENCY_CHALLENGES) {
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
    (nextConfig: ConcurrencySimConfig) => {
      setConfig(nextConfig);
      const nextRunId = runCounter + 1;
      setRunCounter(nextRunId);
      const nextResult = runConcurrencySimulation(nextConfig, nextRunId);
      setResult(nextResult);
      setStressSummary(null);
      setCurrentIndex(0);
      setIsPlaying(true);
      evaluateMissions(nextResult, nextConfig);
    },
    [evaluateMissions, runCounter]
  );

  const handleRun = useCallback(() => {
    runWithConfig(config);
  }, [config, runWithConfig]);

  const handleStressTest = useCallback(() => {
    setStressSummary(runConcurrencyStressTest(config, 20));
  }, [config]);

  const handleReset = () => {
    setConfig(DEFAULT_CONCURRENCY_CONFIG);
    setStressSummary(null);
  };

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
  const currentOversold = activeEvent
    ? Math.max(0, activeEvent.issuedAfter - result.config.initialStock)
    : 0;
  const isHealthyOutcome = !result.deadlocked && result.oversoldCount === 0;

  return (
    <div className="workspace-grid">
      <div className="column-stack">
        {/* Shared Memory & Lock State + Thread Swimlane */}
        <section className="panel" aria-label="스레드 동시성 시뮬레이터">
          <div className="panel-header">
            <h2 className="panel-title">공유 메모리 & 스레드 실행 타임라인</h2>
            <div className="btn-row">
              <button
                id="conc-quick-run"
                type="button"
                className="btn btn-primary btn-compact"
                onClick={handleRun}
              >
                동시 실행
              </button>
              <button
                id="conc-stress-btn"
                type="button"
                className="btn btn-compact"
                onClick={handleStressTest}
              >
                20회 부하 테스트
              </button>
            </div>
          </div>

          <div className="preset-bar" aria-label="원탭 동시성 시나리오 프리셋">
            {LOCK_MODES.map((mode) => (
              <button
                key={mode.id}
                id={`conc-preset-${mode.id}`}
                type="button"
                className={`preset-chip ${
                  config.lockMode === mode.id ? 'preset-active' : ''
                }`}
                onClick={() =>
                  runWithConfig({
                    ...config,
                    lockMode: mode.id,
                  })
                }
              >
                {mode.title}
              </button>
            ))}
          </div>

          {stressSummary && (
            <div
              className={`stress-box ${
                stressSummary.bugRatePct > 0 ? 'stress-danger' : 'stress-safe'
              }`}
            >
              <div className="stress-top">
                <span className="stress-title">
                  랜덤 Context Switch {stressSummary.trials}회 부하 테스트
                </span>
                <span className="status-code-pill">
                  버그 발생률 {stressSummary.bugRatePct}%
                </span>
              </div>
              <p className="stress-verdict">{stressSummary.verdict}</p>
            </div>
          )}

          <div className="memory-grid">
            <div className="memory-card">
              <span className="memory-label">공유 재고 (stock)</span>
              <span className="memory-value">
                {activeEvent ? activeEvent.stockAfter : result.finalStock}
              </span>
            </div>
            <div className="memory-card">
              <span className="memory-label">발급된 쿠폰</span>
              <span className="memory-value">
                {activeEvent ? activeEvent.issuedAfter : result.issuedCount}
              </span>
            </div>
            <div
              className={`memory-card ${
                currentOversold > 0 ? 'memory-danger' : ''
              }`}
            >
              <span className="memory-label">초과 발급 (버그)</span>
              <span className="memory-value">{currentOversold}</span>
            </div>
            <div
              className={`memory-card ${
                activeEvent?.action === 'DEADLOCK' ? 'memory-danger' : ''
              }`}
            >
              <span className="memory-label">현재 락 상태</span>
              <span className="memory-lock-text">
                {activeEvent ? activeEvent.lockSnapshot : '-'}
              </span>
            </div>
          </div>

          {/* Thread Swimlanes */}
          <div className="swimlane-list" role="region" aria-label="스레드별 실행 흐름">
            {result.threadIds.map((tid) => {
              const threadEvents = result.events.filter(
                (ev) => ev.threadId === tid
              );
              return (
                <div key={tid} className="swimlane-row">
                  <span className="swimlane-tid">{tid}</span>
                  <div className="swimlane-chips">
                    {threadEvents.length === 0 ? (
                      <span className="swimlane-empty">대기 / 미진입</span>
                    ) : (
                      threadEvents.map((ev) => {
                        const isSelected = ev.index === currentIndex;
                        const isFuture = ev.index > currentIndex;
                        return (
                          <button
                            key={ev.id}
                            id={`conc-step-${ev.index}`}
                            type="button"
                            className={`thread-chip ${ACTION_CLASS[ev.action]} ${
                              isSelected ? 'selected' : ''
                            } ${isFuture ? 'future' : ''}`}
                            onClick={() => {
                              setIsPlaying(false);
                              setCurrentIndex(ev.index);
                            }}
                          >
                            <span className="chip-tick">t{ev.tick}</span>
                            <span>{ev.shortLabel}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="playback-bar">
            <div className="btn-row">
              <button
                id="conc-step-prev"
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
                id="conc-play-pause"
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
                id="conc-step-next"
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

          <div
            className={`result-banner ${isHealthyOutcome ? 'success' : 'error'}`}
          >
            <span>{result.summary}</span>
            <span className="status-code-pill">
              {result.deadlocked
                ? 'DEADLOCK'
                : result.oversoldCount > 0
                  ? `OVERSOLD +${result.oversoldCount}`
                  : 'SAFE'}
            </span>
          </div>
        </section>

        {/* Step Inspector */}
        {activeEvent && (
          <section className="panel" aria-label="동시성 단계 상세 해설">
            <div className="panel-header">
              <h2 className="panel-title">
                단계 #{activeEvent.index + 1} 상세 분석
              </h2>
              <span className="panel-meta">
                {activeEvent.threadId} · Tick {activeEvent.tick}
              </span>
            </div>

            <div className="inspector-box">
              <h3 className="inspector-heading">{activeEvent.label}</h3>
              <p className="inspector-explain">{activeEvent.explanation}</p>

              <table className="header-table">
                <tbody>
                  <tr>
                    <td className="header-key">Stock 변화</td>
                    <td className="header-val">
                      {activeEvent.stockBefore} → {activeEvent.stockAfter}
                    </td>
                  </tr>
                  <tr>
                    <td className="header-key">누적 발급 수</td>
                    <td className="header-val">{activeEvent.issuedAfter}</td>
                  </tr>
                  <tr>
                    <td className="header-key">락 상태</td>
                    <td className="header-val">{activeEvent.lockSnapshot}</td>
                  </tr>
                </tbody>
              </table>

              <div className="cs-tip">
                <strong>OS · 동시성 핵심 포인트:</strong> {activeEvent.csTip}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Right Column: Controls & Missions */}
      <div className="column-stack">
        <section className="panel" aria-label="동시성 실험 설정">
          <div className="panel-header">
            <h2 className="panel-title">동시성 환경 조작</h2>
            <button
              id="conc-reset"
              type="button"
              className="btn btn-compact"
              onClick={handleReset}
            >
              기본값
            </button>
          </div>

          <div className="control-group">
            <button
              id="conc-run-btn"
              type="button"
              className="btn btn-primary"
              onClick={handleRun}
            >
              {isPlaying
                ? '동시 요청 다시 실행'
                : `동시 요청 ${config.threadCount}개 실행하기`}
            </button>

            <div className="field-block">
              <span className="field-label">동기화 전략 선택</span>
              <div className="mode-list" role="radiogroup" aria-label="동기화 전략">
                {LOCK_MODES.map((mode) => {
                  const selected = config.lockMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      id={`lock-mode-${mode.id}`}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`toggle-btn ${selected ? 'is-on' : ''}`}
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, lockMode: mode.id }))
                      }
                    >
                      <span className="toggle-title">{mode.title}</span>
                      <span className="toggle-state">{mode.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field-block">
              <div className="field-top">
                <label htmlFor="slider-stock" className="field-label">
                  초기 쿠폰 재고 (Initial Stock)
                </label>
                <span className="field-value">{config.initialStock}개</span>
              </div>
              <input
                id="slider-stock"
                className="range-input"
                type="range"
                min={1}
                max={5}
                step={1}
                value={config.initialStock}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    initialStock: Number(e.target.value),
                  }))
                }
              />
            </div>

            <div className="field-block">
              <div className="field-top">
                <label htmlFor="slider-threads" className="field-label">
                  동시 요청 스레드 수 (Threads)
                </label>
                <span className="field-value">{config.threadCount}개</span>
              </div>
              <input
                id="slider-threads"
                className="range-input"
                type="range"
                min={2}
                max={6}
                step={1}
                value={config.threadCount}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    threadCount: Number(e.target.value),
                  }))
                }
              />
            </div>
          </div>
        </section>

        <section className="panel" aria-label="Stage 2 실전 미션">
          <div className="panel-header">
            <h2 className="panel-title">실전 동시성 미션</h2>
            <span className="panel-meta">
              {completedMissions.size} / {CONCURRENCY_CHALLENGES.length} 완료
            </span>
          </div>

          <div className="challenge-list">
            {CONCURRENCY_CHALLENGES.map((challenge) => {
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
