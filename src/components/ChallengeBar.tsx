import type { NetworkChallenge } from '../types/network';

interface ChallengeBarProps {
  challenges: NetworkChallenge[];
  completedIds: Set<string>;
}

export function ChallengeBar({ challenges, completedIds }: ChallengeBarProps) {
  const completedCount = completedIds.size;

  return (
    <section className="panel" aria-label="실습 미션">
      <div className="panel-header">
        <h2 className="panel-title">실전 디버깅 미션</h2>
        <span className="panel-meta">
          {completedCount} / {challenges.length} 완료
        </span>
      </div>

      <div className="challenge-list">
        {challenges.map((challenge) => {
          const done = completedIds.has(challenge.id);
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
              {!done && <p className="challenge-hint">힌트: {challenge.hint}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
