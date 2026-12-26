import { useCallback, useEffect, useState } from 'react';
import { CACHE_CHALLENGES } from '../data/cacheChallenges';
import {
  DEFAULT_CACHE_CONFIG,
  PRESET_SEQUENCES,
  runCacheSimulation,
} from '../engine/cacheEngine';
import type {
  CachePolicy,
  CacheScenarioMode,
  CacheSimConfig,
  CacheSimResult,
  CacheStepOutcome,
} from '../types/cache';

const AVAILABLE_KEYS = ['CPN-A', 'CPN-B', 'CPN-C', 'CPN-D', 'CPN-E'];

const OUTCOME_TAG: Record<CacheStepOutcome, { text: string; cls: string }> = {
  HIT: { text: 'HIT', cls: 'phase-TLS' },
  MISS: { text: 'MISS', cls: 'phase-HTTP' },
  EVICT: { text: 'EVICT', cls: 'phase-ERROR' },
  COALESCED: { text: '공유됨', cls: 'phase-DNS' },
  DB_SPIKE: { text: 'DB 폭주', cls: 'phase-ERROR' },
};

export function CacheLab() {
  const [config, setConfig] = useState<CacheSimConfig>(DEFAULT_CACHE_CONFIG);
  const [runCounter, setRunCounter] = useState(1);
  const [result, setResult] = useState<CacheSimResult>(() =>
    runCacheSimulation(DEFAULT_CACHE_CONFIG, 1)
  );
  const [currentIndex, setCurrentIndex] = useState<number>(
    () => result.events.length - 1
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [completedMissions, setCompletedMissions] = useState<Set<string>>(
    () => new Set()
  );

  const evaluateMissions = useCallback(
    (nextResult: CacheSimResult, usedConfig: CacheSimConfig) => {
      setCompletedMissions((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const m of CACHE_CHALLENGES) {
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
    (nextConfig: CacheSimConfig, jumpToEnd = false) => {
      setConfig(nextConfig);
      const nextRunId = runCounter + 1;
      setRunCounter(nextRunId);
      const nextResult = runCacheSimulation(nextConfig, nextRunId);
      setResult(nextResult);
      if (jumpToEnd) {
        setCurrentIndex(Math.max(0, nextResult.events.length - 1));
        setIsPlaying(false);
      } else {
        setCurrentIndex(0);
        setIsPlaying(true);
      }
      evaluateMissions(nextResult, nextConfig);
    },
    [evaluateMissions, runCounter]
  );

  const handleRun = useCallback(() => {
    runWithConfig(config, false);
  }, [config, runWithConfig]);

  const handleAppendKey = (key: string) => {
    const baseSeq = config.sequence.length >= 12 ? [] : config.sequence;
    const nextConfig: CacheSimConfig = {
      ...config,
      mode: 'eviction',
      sequence: [...baseSeq, key],
    };
    runWithConfig(nextConfig, true);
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
  const visibleSlots = activeEvent ? activeEvent.slotsAfter : [];
  const slotCapacity =
    result.config.mode === 'eviction' ? result.config.capacity : 1;
  const isDangerResult = result.config.mode === 'stampede-bug';

  return (
    <div className="workspace-grid">
      <div className="column-stack">
        {/* Top Interactive Cache Visualizer */}
        <section className="panel" aria-label="메모리 캐시 시뮬레이터">
          <div className="panel-header">
            <h2 className="panel-title">메모리 캐시 슬롯 & 요청 흐름</h2>
            <button
              id="cache-quick-run"
              type="button"
              className="btn btn-primary btn-compact"
              onClick={handleRun}
            >
              시뮬레이션 실행
            </button>
          </div>

          {/* One-Tap Presets */}
          <div className="preset-bar" aria-label="원탭 캐시 시나리오 프리셋">
            <button
              id="cache-preset-lru"
              type="button"
              className={`preset-chip ${
                config.mode === 'eviction' &&
                config.policy === 'lru' &&
                config.sequence === PRESET_SEQUENCES.recency
                  ? 'preset-active'
                  : ''
              }`}
              onClick={() =>
                runWithConfig({
                  ...DEFAULT_CACHE_CONFIG,
                  mode: 'eviction',
                  policy: 'lru',
                  capacity: 3,
                  sequence: PRESET_SEQUENCES.recency,
                })
              }
            >
              인기 키 반복 (LRU)
            </button>
            <button
              id="cache-preset-lfu"
              type="button"
              className={`preset-chip ${
                config.mode === 'eviction' && config.policy === 'lfu'
                  ? 'preset-active'
                  : ''
              }`}
              onClick={() =>
                runWithConfig({
                  ...DEFAULT_CACHE_CONFIG,
                  mode: 'eviction',
                  policy: 'lfu',
                  capacity: 3,
                  sequence: PRESET_SEQUENCES.scanPollution,
                })
              }
            >
              스캔 오염 (LFU)
            </button>
            <button
              id="cache-preset-fifo"
              type="button"
              className={`preset-chip ${
                config.mode === 'eviction' && config.policy === 'fifo'
                  ? 'preset-active'
                  : ''
              }`}
              onClick={() =>
                runWithConfig({
                  ...DEFAULT_CACHE_CONFIG,
                  mode: 'eviction',
                  policy: 'fifo',
                  capacity: 3,
                  sequence: PRESET_SEQUENCES.recency,
                })
              }
            >
              FIFO 비교
            </button>
            <button
              id="cache-preset-stampede-bug"
              type="button"
              className={`preset-chip ${
                config.mode === 'stampede-bug' ? 'preset-active' : ''
              }`}
              onClick={() =>
                runWithConfig({
                  ...config,
                  mode: 'stampede-bug',
                })
              }
            >
              Stampede 장애
            </button>
            <button
              id="cache-preset-stampede-safe"
              type="button"
              className={`preset-chip ${
                config.mode === 'stampede-protected' ? 'preset-active' : ''
              }`}
              onClick={() =>
                runWithConfig({
                  ...config,
                  mode: 'stampede-protected',
                })
              }
            >
              Singleflight 방어
            </button>
          </div>

          {/* Key Metrics */}
          <div className="memory-grid">
            <div className="memory-card">
              <span className="memory-label">캐시 히트율</span>
              <span className="memory-value">{result.hitRatePct}%</span>
            </div>
            <div
              className={`memory-card ${isDangerResult ? 'memory-danger' : ''}`}
            >
              <span className="memory-label">DB 조회 수</span>
              <span className="memory-value">{result.dbQueries}회</span>
            </div>
            <div className="memory-card">
              <span className="memory-label">교체 (Evict)</span>
              <span className="memory-value">{result.evictions}회</span>
            </div>
            <div
              className={`memory-card ${isDangerResult ? 'memory-danger' : ''}`}
            >
              <span className="memory-label">평균 응답시간</span>
              <span className="memory-value">{result.avgLatencyMs}ms</span>
            </div>
          </div>

          {/* Visual Cache Slots */}
          <div className="cache-slots-box">
            <div className="cache-slots-header">
              <span>
                {result.config.mode === 'eviction'
                  ? `메모리 캐시 (${result.config.policy.toUpperCase()} · ${visibleSlots.length}/${slotCapacity} 슬롯)`
                  : '인기 키 캐시 슬롯 (CPN-HOT · TTL 만료 직후)'}
              </span>
              {activeEvent?.evictedKey && (
                <span className="drop-pill">
                  교체됨: {activeEvent.evictedKey}
                </span>
              )}
            </div>

            <div className="cache-slots-grid">
              {Array.from({ length: slotCapacity }).map((_, slotIdx) => {
                const item = visibleSlots[slotIdx];
                const isJustTouched = item && activeEvent?.key === item.key;
                return (
                  <div
                    key={slotIdx}
                    className={`cache-slot-card ${
                      item ? 'filled' : 'empty'
                    } ${isJustTouched ? 'touched' : ''}`}
                  >
                    <span className="slot-index">SLOT {slotIdx + 1}</span>
                    {item ? (
                      <>
                        <span className="slot-key">{item.key}</span>
                        <span className="slot-meta">
                          hits {item.accessCount} · t{item.lastUsedAt}
                        </span>
                      </>
                    ) : (
                      <span className="slot-empty-text">비어 있음</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Interactive Key Tap Bar (Eviction mode) */}
            {config.mode === 'eviction' && (
              <div className="key-tap-row">
                <span className="key-tap-label">직접 요청 추가:</span>
                {AVAILABLE_KEYS.map((k) => (
                  <button
                    key={k}
                    id={`cache-tap-${k}`}
                    type="button"
                    className="key-tap-btn"
                    onClick={() => handleAppendKey(k)}
                  >
                    +{k}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Playback Controls */}
          <div className="playback-bar">
            <div className="btn-row">
              <button
                id="cache-step-prev"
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
                id="cache-play-pause"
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
                id="cache-step-next"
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
            className={`result-banner ${isDangerResult ? 'error' : 'success'}`}
          >
            <span>{result.summary}</span>
            <span className="status-code-pill">
              {isDangerResult
                ? `DB x${result.dbQueries}`
                : `HIT ${result.hitRatePct}%`}
            </span>
          </div>
        </section>

        {/* Timeline & CS Inspector */}
        <section className="panel" aria-label="캐시 요청 타임라인 및 상세 분석">
          <div className="panel-header">
            <h2 className="panel-title">요청 타임라인 & 원리 분석</h2>
            <span className="panel-meta">단계를 탭해 상세 확인</span>
          </div>

          <div className="timeline-list">
            {result.events.map((ev) => {
              const isSelected = ev.index === currentIndex;
              const isFuture = ev.index > currentIndex;
              const tag = OUTCOME_TAG[ev.outcome];
              return (
                <button
                  key={ev.id}
                  id={`cache-row-${ev.index}`}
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
                    <span className={`phase-tag ${tag.cls}`}>{tag.text}</span>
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
                <strong>메모리 · 캐시 핵심 포인트:</strong> {activeEvent.csTip}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Controls & Missions */}
      <div className="column-stack">
        <section className="panel" aria-label="캐시 환경 설정">
          <div className="panel-header">
            <h2 className="panel-title">캐시 환경 조작</h2>
            <button
              id="cache-reset-btn"
              type="button"
              className="btn btn-compact"
              onClick={() => setConfig(DEFAULT_CACHE_CONFIG)}
            >
              기본값
            </button>
          </div>

          <div className="control-group">
            <div className="field-block">
              <span className="field-label">실험 모드</span>
              <div className="mode-list" role="radiogroup" aria-label="캐시 실험 모드">
                {(
                  [
                    {
                      id: 'eviction',
                      title: '캐시 교체 정책 비교',
                      sub: 'LRU · FIFO · LFU 동작 비교',
                    },
                    {
                      id: 'stampede-bug',
                      title: 'Cache Stampede 장애',
                      sub: 'TTL 만료 시 DB 동시 폭주',
                    },
                    {
                      id: 'stampede-protected',
                      title: 'Singleflight 요청 병합',
                      sub: '리더 1회 조회 후 결과 공유',
                    },
                  ] as Array<{
                    id: CacheScenarioMode;
                    title: string;
                    sub: string;
                  }>
                ).map((m) => (
                  <button
                    key={m.id}
                    id={`cache-mode-${m.id}`}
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
                    <span className="toggle-state">{m.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {config.mode === 'eviction' ? (
              <>
                <div className="field-block">
                  <span className="field-label">교체 정책 (Eviction Policy)</span>
                  <div className="segment-control-3" role="radiogroup" aria-label="캐시 교체 정책">
                    {(['lru', 'fifo', 'lfu'] as CachePolicy[]).map((p) => (
                      <button
                        key={p}
                        id={`cache-policy-${p}`}
                        type="button"
                        role="radio"
                        aria-checked={config.policy === p}
                        className={`segment-option ${
                          config.policy === p ? 'selected' : ''
                        }`}
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, policy: p }))
                        }
                      >
                        {p.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-block">
                  <div className="field-top">
                    <label htmlFor="slider-capacity" className="field-label">
                      캐시 용량 (Capacity)
                    </label>
                    <span className="field-value">{config.capacity}칸</span>
                  </div>
                  <input
                    id="slider-capacity"
                    className="range-input"
                    type="range"
                    min={2}
                    max={5}
                    step={1}
                    value={config.capacity}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        capacity: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </>
            ) : (
              <div className="field-block">
                <div className="field-top">
                  <label htmlFor="slider-stampede" className="field-label">
                    TTL 만료 시 동시 요청 수
                  </label>
                  <span className="field-value">
                    {config.stampedeConcurrency}개
                  </span>
                </div>
                <input
                  id="slider-stampede"
                  className="range-input"
                  type="range"
                  min={4}
                  max={12}
                  step={1}
                  value={config.stampedeConcurrency}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      stampedeConcurrency: Number(e.target.value),
                    }))
                  }
                />
              </div>
            )}
          </div>
        </section>

        {/* Missions */}
        <section className="panel" aria-label="Stage 3 실전 미션">
          <div className="panel-header">
            <h2 className="panel-title">실전 캐시 미션</h2>
            <span className="panel-meta">
              {completedMissions.size} / {CACHE_CHALLENGES.length} 완료
            </span>
          </div>

          <div className="challenge-list">
            {CACHE_CHALLENGES.map((challenge) => {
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
