export interface MissionItem {
  id: string;
  title: string;
  goal: string;
  hint: string;
}

interface MissionPanelProps {
  title: string;
  missions: MissionItem[];
  completedIds: Set<string>;
}

export function MissionPanel({
  title,
  missions,
  completedIds,
}: MissionPanelProps) {
  const completedCount = missions.filter((m) => completedIds.has(m.id)).length;

  return (
    <section className="panel" aria-label={title}>
      <div className="panel-header">
        <h2 className="panel-title">{title}</h2>
        <span className="panel-meta">
          {completedCount} / {missions.length} 완료
        </span>
      </div>

      <div className="challenge-list">
        {missions.map((mission) => {
          const done = completedIds.has(mission.id);
          return (
            <div
              key={mission.id}
              className={`challenge-item ${done ? 'completed' : ''}`}
            >
              <div className="challenge-top">
                <span className="challenge-title">{mission.title}</span>
                <span className="challenge-badge">
                  {done ? '완료' : '진행 전'}
                </span>
              </div>
              <p className="challenge-goal">{mission.goal}</p>
              {!done && <p className="challenge-hint">힌트: {mission.hint}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
