import { useState } from 'react';
import type { StageDefinition, StageId } from '../types/stage';

interface HeaderProps {
  stages: StageDefinition[];
  activeStageId: StageId;
  totalCompleted: number;
  totalMissions: number;
  isStageComplete: (stageId: StageId) => boolean;
  onSelectStage: (id: StageId) => void;
  onResetProgress: () => void;
  onOpenCheatsheet: () => void;
}

export function Header({
  stages,
  activeStageId,
  totalCompleted,
  totalMissions,
  isStageComplete,
  onSelectStage,
  onResetProgress,
  onOpenCheatsheet,
}: HeaderProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard API unavailable
    }
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-top">
          <div className="brand-group">
            <span className="brand-title">Click to Disk</span>
            <span className="brand-subtitle">
              요청 하나의 여정으로 배우는 CS 인터랙티브 랩
            </span>
          </div>

          <div className="header-actions">
            <span
              className={`progress-pill ${
                totalCompleted === totalMissions ? 'all-done' : ''
              }`}
              aria-label="전체 미션 진행도"
            >
              미션 {totalCompleted} / {totalMissions}
            </span>
            <button
              id="btn-open-cheatsheet"
              type="button"
              className="header-action-btn"
              onClick={onOpenCheatsheet}
            >
              면접 치트시트
            </button>
            {totalCompleted > 0 && (
              <button
                id="btn-reset-progress"
                type="button"
                className="header-action-btn"
                onClick={onResetProgress}
                title="미션 기록 초기화"
              >
                초기화
              </button>
            )}
            <button
              id="btn-share-stage"
              type="button"
              className="header-action-btn"
              onClick={handleCopyLink}
            >
              {copied ? '링크 복사됨!' : '링크 복사'}
            </button>
          </div>
        </div>

        <nav className="stage-nav" aria-label="학습 스테이지">
          {stages.map((stage) => {
            const isActive = stage.id === activeStageId;
            const stageDone = isStageComplete(stage.id);
            return (
              <button
                key={stage.id}
                id={`stage-tab-${stage.id}`}
                type="button"
                className={`stage-tab ${isActive ? 'active' : ''}`}
                onClick={() => onSelectStage(stage.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="stage-order">0{stage.order}</span>
                <span>{stage.shortTitle}</span>
                {stageDone && (
                  <span className="stage-done-mark" aria-label="완료">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
