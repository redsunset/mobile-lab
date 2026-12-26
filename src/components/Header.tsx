import type { StageDefinition, StageId } from '../types/stage';

interface HeaderProps {
  stages: StageDefinition[];
  activeStageId: StageId;
  onSelectStage: (id: StageId) => void;
}

export function Header({ stages, activeStageId, onSelectStage }: HeaderProps) {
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
        </div>

        <nav className="stage-nav" aria-label="학습 스테이지">
          {stages.map((stage) => {
            const isActive = stage.id === activeStageId;
            const isLocked = stage.status === 'coming-soon';
            return (
              <button
                key={stage.id}
                id={`stage-tab-${stage.id}`}
                type="button"
                className={`stage-tab ${isActive ? 'active' : ''} ${
                  isLocked ? 'locked' : ''
                }`}
                onClick={() => onSelectStage(stage.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="stage-order">0{stage.order}</span>
                <span>{stage.shortTitle}</span>
                {isLocked && <span className="stage-soon-tag">예정</span>}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
