import { useCallback, useEffect, useState } from 'react';
import { DATABASE_CHALLENGES } from '../data/databaseChallenges';
import {
  DEFAULT_DATABASE_CONFIG,
  runDatabaseSimulation,
} from '../engine/databaseEngine';
import type {
  DatabaseScenarioMode,
  DatabaseSimConfig,
  DatabaseSimResult,
} from '../types/database';
import { MissionPanel } from './MissionPanel';
import { PlaybackBar } from './PlaybackBar';

const SAMPLE_KEYS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
const QUICK_INSERT_KEYS = [15, 25, 35, 55, 65, 85, 95];

const SCENARIO_MODES: Array<{
  id: DatabaseScenarioMode;
  title: string;
  subtitle: string;
}> = [
  { id: 'btree-point', title: 'B+Tree 단건 조회', subtitle: '인덱스로 O(log N) 탐색' },
  { id: 'full-scan', title: 'Full Table Scan', subtitle: '인덱스 없이 전체 페이지 스캔' },
  { id: 'btree-range', title: 'B+Tree 범위 검색', subtitle: '리프 연결 리스트(→) 순차 스캔' },
  { id: 'btree-insert', title: 'B+Tree 동적 INSERT', subtitle: '키 삽입 & 리프 페이지 분할' },
  { id: 'tx-dirty-read', title: 'Dirty Read 버그', subtitle: 'READ UNCOMMITTED 미커밋 읽기' },
  { id: 'tx-mvcc-safe', title: 'MVCC 스냅샷 방어', subtitle: 'READ COMMITTED Undo Log 보호' },
];

function computeLeafPositions(count: number, viewWidth: number): number[] {
  if (count <= 1) return [viewWidth / 2];
  const margin = 76;
  const usable = viewWidth - margin * 2;
  const step = usable / (count - 1);
  return Array.from({ length: count }, (_, i) => Math.round(margin + i * step));
}

interface DatabaseLabProps {
  completedIds: Set<string>;
  onCompleteMissions: (ids: string[]) => void;
}

export function DatabaseLab({
  completedIds,
  onCompleteMissions,
}: DatabaseLabProps) {
  const [config, setConfig] = useState<DatabaseSimConfig>(
    DEFAULT_DATABASE_CONFIG
  );
  const [runCounter, setRunCounter] = useState(1);
  const [result, setResult] = useState<DatabaseSimResult>(() =>
    runDatabaseSimulation(DEFAULT_DATABASE_CONFIG, 1)
  );
  const [currentIndex, setCurrentIndex] = useState<number>(
    () => result.events.length - 1
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const runWithConfig = useCallback(
    (nextConfig: DatabaseSimConfig) => {
      setConfig(nextConfig);
      const nextRunId = runCounter + 1;
      setRunCounter(nextRunId);
      const nextResult = runDatabaseSimulation(nextConfig, nextRunId);
      setResult(nextResult);
      setCurrentIndex(0);
      setIsPlaying(true);

      const newlyCompleted = DATABASE_CHALLENGES.filter((m) =>
        m.check(nextResult, nextConfig)
      ).map((m) => m.id);
      onCompleteMissions(newlyCompleted);
    },
    [onCompleteMissions, runCounter]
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
    }, 620);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentIndex, result.events.length]);

  const activeEvent = result.events[currentIndex] ?? result.events[0] ?? null;
  const visitedSoFar = new Set(
    result.events
      .slice(0, currentIndex + 1)
      .map((e) => e.activeNodeId)
      .filter((id): id is string => id !== null)
  );

  const rootNode = result.treeNodes.find((n) => n.level === 'root');
  const leafNodes = result.treeNodes.filter((n) => n.level === 'leaf');
  const isDanger = result.dirtyReadOccurred || result.config.mode === 'full-scan';

  return (
    <div className="workspace-grid">
      <div className="column-stack">
        {/* B+Tree & Disk Page Visualizer */}
        <section className="panel" aria-label="B+Tree 인덱스 및 디스크 페이지 시뮬레이터">
          <div className="panel-header">
            <h2 className="panel-title">B+Tree 인덱스 & 디스크 페이지</h2>
            <button
              id="db-quick-run"
              type="button"
              className="btn btn-primary btn-compact"
              onClick={handleRun}
            >
              쿼리 실행
            </button>
          </div>

          <div className="preset-bar" aria-label="원탭 DB 시나리오 프리셋">
            {SCENARIO_MODES.map((m) => (
              <button
                key={m.id}
                id={`db-preset-${m.id}`}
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

          {activeEvent && (
            <div className="sql-bar" aria-label="실행 중인 SQL 쿼리">
              <code>{activeEvent.sqlPreview}</code>
            </div>
          )}

          {/* Key Metrics */}
          <div className="memory-grid">
            <div
              className={`memory-card ${
                result.config.mode === 'full-scan' ? 'memory-danger' : ''
              }`}
            >
              <span className="memory-label">페이지 디스크 I/O</span>
              <span className="memory-value">{result.totalDiskIo}회</span>
            </div>
            <div
              className={`memory-card ${
                result.config.mode === 'full-scan' ? 'memory-danger' : ''
              }`}
            >
              <span className="memory-label">100만 건 환산 I/O</span>
              <span className="memory-value">
                ~{result.projected1MTableIo.toLocaleString()}회
              </span>
            </div>
            <div className="memory-card">
              <span className="memory-label">조회된 레코드</span>
              <span className="memory-value">{result.matchedKeys.length}건</span>
            </div>
            <div
              className={`memory-card ${
                result.dirtyReadOccurred ? 'memory-danger' : ''
              }`}
            >
              <span className="memory-label">데이터 정합성</span>
              <span className="memory-lock-text">
                {result.dirtyReadOccurred ? 'Dirty Read 오염' : '정상 (Consistent)'}
              </span>
            </div>
          </div>

          {/* B+Tree SVG Diagram */}
          {(() => {
            const viewWidth = Math.max(640, leafNodes.length * 150);
            const centerX = viewWidth / 2;
            const leafPositions = computeLeafPositions(
              leafNodes.length,
              viewWidth
            );
            const halfW = 58;

            return (
              <div
                className="canvas-wrapper"
                role="img"
                aria-label="B+Tree 인덱스 구조"
              >
                <svg
                  className="topology-svg"
                  viewBox={`0 0 ${viewWidth} 220`}
                  xmlns="http://www.w3.org/2000/svg"
                >
                  {/* Root -> Leaf edges */}
                  {leafNodes.map((leaf, idx) => {
                    const isRootVisited = visitedSoFar.has('root');
                    const isLeafVisited = visitedSoFar.has(leaf.id);
                    const activeEdge =
                      (isRootVisited &&
                        isLeafVisited &&
                        (result.config.mode === 'btree-point' ||
                          (result.config.mode === 'btree-range' &&
                            leaf.id === result.visitedNodeIds[1]))) ||
                      (result.config.mode === 'btree-insert' &&
                        activeEvent?.activeNodeId === leaf.id);

                    return (
                      <line
                        key={`edge-${leaf.id}`}
                        x1={centerX}
                        y1={64}
                        x2={leafPositions[idx]}
                        y2={132}
                        stroke={
                          activeEdge
                            ? 'hsl(217, 76%, 46%)'
                            : 'hsl(220, 14%, 84%)'
                        }
                        strokeWidth={activeEdge ? 2.8 : 1.5}
                      />
                    );
                  })}

                  {/* Leaf -> Leaf Sibling Linked List Arrows */}
                  {leafNodes.slice(0, -1).map((leaf, idx) => {
                    const nextLeaf = leafNodes[idx + 1];
                    const isSiblingActive =
                      result.config.mode === 'btree-range' &&
                      visitedSoFar.has(leaf.id) &&
                      visitedSoFar.has(nextLeaf.id);
                    const x1 = leafPositions[idx] + halfW;
                    const x2 = leafPositions[idx + 1] - halfW - 2;

                    return (
                      <g key={`sib-${leaf.id}`}>
                        <line
                          x1={x1}
                          y1={164}
                          x2={x2}
                          y2={164}
                          stroke={
                            isSiblingActive
                              ? 'hsl(154, 64%, 34%)'
                              : 'hsl(220, 14%, 78%)'
                          }
                          strokeWidth={isSiblingActive ? 2.6 : 1.5}
                          strokeDasharray={isSiblingActive ? undefined : '3 3'}
                        />
                        <polygon
                          points={`${x2},164 ${x2 - 7},159 ${x2 - 7},169`}
                          fill={
                            isSiblingActive
                              ? 'hsl(154, 64%, 34%)'
                              : 'hsl(220, 14%, 78%)'
                          }
                        />
                      </g>
                    );
                  })}

                  {/* Root Node */}
                  {rootNode && (
                    <g transform={`translate(${centerX}, 38)`}>
                      <rect
                        x={-125}
                        y={-24}
                        width={250}
                        height={48}
                        rx={9}
                        fill={
                          activeEvent?.activeNodeId === 'root' ||
                          (result.config.mode === 'btree-insert' &&
                            result.splitCount > 0)
                            ? 'hsl(217, 80%, 95%)'
                            : '#ffffff'
                        }
                        stroke={
                          visitedSoFar.has('root') || result.splitCount > 0
                            ? 'hsl(217, 76%, 46%)'
                            : 'hsl(220, 14%, 78%)'
                        }
                        strokeWidth={
                          visitedSoFar.has('root') || result.splitCount > 0
                            ? 2.2
                            : 1.25
                        }
                      />
                      <text
                        x={0}
                        y={-6}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="600"
                        fill="hsl(220, 13%, 44%)"
                      >
                        ROOT INDEX PAGE
                      </text>
                      <text
                        x={0}
                        y={13}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                        fill="hsl(222, 28%, 14%)"
                      >
                        {rootNode.keys.join('  |  ')}
                      </text>
                    </g>
                  )}

                  {/* Leaf Nodes (Disk Data Pages) */}
                  {leafNodes.map((leaf, idx) => {
                    const isCurrent = activeEvent?.activeNodeId === leaf.id;
                    const isVisited = visitedSoFar.has(leaf.id);
                    const isError =
                      isCurrent && activeEvent?.phase === 'ERROR';

                    const fill = isError
                      ? 'hsl(354, 80%, 95%)'
                      : isCurrent
                        ? 'hsl(154, 54%, 93%)'
                        : isVisited
                          ? 'hsl(217, 80%, 97%)'
                          : '#ffffff';

                    const stroke = isError
                      ? 'hsl(354, 72%, 48%)'
                      : isCurrent
                        ? 'hsl(154, 64%, 34%)'
                        : isVisited
                          ? 'hsl(217, 76%, 46%)'
                          : 'hsl(220, 14%, 78%)';

                    return (
                      <g
                        key={leaf.id}
                        transform={`translate(${leafPositions[idx]}, 164)`}
                      >
                        <rect
                          x={-halfW}
                          y={-32}
                          width={halfW * 2}
                          height={64}
                          rx={9}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isCurrent || isVisited ? 2 : 1.25}
                        />
                        <text
                          x={0}
                          y={-10}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="600"
                          fill="hsl(220, 13%, 44%)"
                        >
                          LEAF #{idx + 1}
                        </text>
                        <text
                          x={0}
                          y={11}
                          textAnchor="middle"
                          fontSize="11.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                          fill="hsl(222, 28%, 14%)"
                        >
                          {leaf.keys.join(' · ')}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {config.mode === 'btree-insert' && (
                  <div className="key-tap-row">
                    <span className="key-tap-label">키 직접 INSERT:</span>
                    {QUICK_INSERT_KEYS.map((k) => (
                      <button
                        key={k}
                        id={`db-insert-key-${k}`}
                        type="button"
                        className="key-tap-btn"
                        onClick={() => {
                          if (config.insertedKeys.includes(k)) return;
                          runWithConfig({
                            ...config,
                            mode: 'btree-insert',
                            insertedKeys: [...config.insertedKeys, k],
                          });
                        }}
                        disabled={config.insertedKeys.includes(k)}
                      >
                        +{k}
                      </button>
                    ))}
                    <button
                      id="db-insert-reset"
                      type="button"
                      className="key-tap-btn"
                      onClick={() =>
                        runWithConfig({
                          ...config,
                          mode: 'btree-insert',
                          insertedKeys: [25],
                        })
                      }
                    >
                      초기화
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          <PlaybackBar
            idPrefix="db"
            currentIndex={currentIndex}
            totalSteps={result.events.length}
            isPlaying={isPlaying}
            onPrev={() => {
              setIsPlaying(false);
              setCurrentIndex((prev) => Math.max(0, prev - 1));
            }}
            onTogglePlay={() => {
              if (isPlaying) {
                setIsPlaying(false);
                return;
              }
              if (currentIndex >= result.events.length - 1) {
                setCurrentIndex(0);
              }
              setIsPlaying(true);
            }}
            onNext={() => {
              setIsPlaying(false);
              setCurrentIndex((prev) =>
                Math.min(result.events.length - 1, prev + 1)
              );
            }}
          />

          <div className={`result-banner ${isDanger ? 'error' : 'success'}`}>
            <span>{result.summary}</span>
            <span className="status-code-pill">
              {result.dirtyReadOccurred
                ? 'DIRTY READ'
                : `${result.totalDiskIo} I/O`}
            </span>
          </div>
        </section>

        {/* Execution Plan Timeline & CS Inspector */}
        <section className="panel" aria-label="실행 계획 및 상세 분석">
          <div className="panel-header">
            <h2 className="panel-title">실행 계획 (Execution Plan) & 해설</h2>
            <span className="panel-meta">단계를 탭해 상세 확인</span>
          </div>

          <div className="timeline-list">
            {result.events.map((ev) => {
              const isSelected = ev.index === currentIndex;
              const isFuture = ev.index > currentIndex;
              const tagClass =
                ev.phase === 'ERROR'
                  ? 'phase-ERROR'
                  : ev.phase === 'OK'
                    ? 'phase-TLS'
                    : ev.phase === 'INDEX'
                      ? 'phase-TCP'
                      : ev.phase === 'TX'
                        ? 'phase-DNS'
                        : 'phase-HTTP';

              return (
                <button
                  key={ev.id}
                  id={`db-row-${ev.index}`}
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
                    <span className={`phase-tag ${tagClass}`}>{ev.phase}</span>
                    <span className="timeline-label">{ev.label}</span>
                  </span>
                  <span className="timeline-right">
                    <span>+{ev.ioCost} I/O</span>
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
                <strong>데이터베이스 핵심 포인트:</strong> {activeEvent.csTip}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Controls & Missions */}
      <div className="column-stack">
        <section className="panel" aria-label="DB 쿼리 조건 조작">
          <div className="panel-header">
            <h2 className="panel-title">쿼리 & 격리 수준 조작</h2>
            <button
              id="db-reset-btn"
              type="button"
              className="btn btn-compact"
              onClick={() => setConfig(DEFAULT_DATABASE_CONFIG)}
            >
              기본값
            </button>
          </div>

          <div className="control-group">
            <div className="field-block">
              <span className="field-label">실험 모드</span>
              <div className="mode-list" role="radiogroup" aria-label="DB 실험 모드">
                {SCENARIO_MODES.map((m) => (
                  <button
                    key={m.id}
                    id={`db-mode-${m.id}`}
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

            {(config.mode === 'btree-point' || config.mode === 'full-scan') && (
              <div className="field-block">
                <div className="field-top">
                  <span className="field-label">조회할 coupon_id</span>
                  <span className="field-value">{config.targetKey}</span>
                </div>
                <div className="preset-bar">
                  {SAMPLE_KEYS.map((k) => (
                    <button
                      key={k}
                      id={`db-key-${k}`}
                      type="button"
                      className={`preset-chip ${
                        config.targetKey === k ? 'preset-active' : ''
                      }`}
                      onClick={() =>
                        runWithConfig({ ...config, targetKey: k })
                      }
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {config.mode === 'btree-range' && (
              <>
                <div className="field-block">
                  <div className="field-top">
                    <label htmlFor="slider-range-start" className="field-label">
                      범위 시작 (BETWEEN 시작)
                    </label>
                    <span className="field-value">{config.rangeStart}</span>
                  </div>
                  <input
                    id="slider-range-start"
                    className="range-input"
                    type="range"
                    min={10}
                    max={110}
                    step={10}
                    value={config.rangeStart}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        rangeStart: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div className="field-block">
                  <div className="field-top">
                    <label htmlFor="slider-range-end" className="field-label">
                      범위 끝 (BETWEEN 끝)
                    </label>
                    <span className="field-value">{config.rangeEnd}</span>
                  </div>
                  <input
                    id="slider-range-end"
                    className="range-input"
                    type="range"
                    min={20}
                    max={120}
                    step={10}
                    value={config.rangeEnd}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        rangeEnd: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </>
            )}
          </div>
        </section>

        <MissionPanel
          title="실전 DB 미션"
          missions={DATABASE_CHALLENGES}
          completedIds={completedIds}
        />
      </div>
    </div>
  );
}
