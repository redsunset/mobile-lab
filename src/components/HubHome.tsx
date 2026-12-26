import type { LabDefinition, LabId } from '../data/labs';

interface HubHomeProps {
  labs: LabDefinition[];
  clickToDiskCompleted: number;
  clickToDiskTotal: number;
  onEnterLab: (labId: LabId) => void;
  onOpenCheatsheet: () => void;
}

export function HubHome({
  labs,
  clickToDiskCompleted,
  clickToDiskTotal,
  onEnterLab,
  onOpenCheatsheet,
}: HubHomeProps) {
  return (
    <div className="hub-container">
      <section className="hub-hero">
        <h1 className="hub-heading">
          직접 만져보며 이해하는 CS · 개발 시각화 랩
        </h1>
        <p className="hub-lead">
          글로만 읽던 네트워크, 운영체제, 데이터베이스, 인프라 원리를 직접
          장애를 일으키고 해결하며 체감하는 인터랙티브 학습 아카이브입니다.
        </p>

        <div className="btn-row">
          <button
            id="hub-cta-click-to-disk"
            type="button"
            className="btn btn-primary"
            onClick={() => onEnterLab('click-to-disk')}
          >
            Click to Disk 시작하기
          </button>
          <button
            id="hub-cta-cheatsheet"
            type="button"
            className="btn"
            onClick={onOpenCheatsheet}
          >
            CS 면접 치트시트
          </button>
        </div>
      </section>

      <section aria-label="인터랙티브 랩 목록">
        <div className="hub-section-head">
          <h2 className="panel-title">시리즈 목록</h2>
          <span className="panel-meta">
            1개 운영 중 · {labs.length - 1}개 예정
          </span>
        </div>

        <div className="hub-grid">
          {labs.map((lab) => {
            const isAvailable = lab.status === 'available';
            const isCtd = lab.id === 'click-to-disk';

            return (
              <article
                key={lab.id}
                className={`hub-card ${isAvailable ? 'available' : 'planned'}`}
              >
                <div className="hub-card-top">
                  <span className="hub-order">LAB 0{lab.order}</span>
                  {isAvailable ? (
                    <span
                      className={`progress-pill ${
                        isCtd && clickToDiskCompleted === clickToDiskTotal
                          ? 'all-done'
                          : ''
                      }`}
                    >
                      {isCtd
                        ? `미션 ${clickToDiskCompleted} / ${clickToDiskTotal}`
                        : '이용 가능'}
                    </span>
                  ) : (
                    <span className="stage-soon-tag">준비 중</span>
                  )}
                </div>

                <h3 className="hub-card-title">{lab.title}</h3>
                <p className="hub-card-sub">{lab.subtitle}</p>
                <p className="hub-card-desc">{lab.description}</p>

                <div className="hub-topics">
                  {lab.topics.map((topic) => (
                    <span key={topic} className="cheat-kw">
                      {topic}
                    </span>
                  ))}
                </div>

                <div className="hub-card-footer">
                  {isAvailable ? (
                    <button
                      id={`hub-enter-${lab.id}`}
                      type="button"
                      className="btn btn-primary btn-compact"
                      onClick={() => onEnterLab(lab.id)}
                    >
                      랩 열기 →
                    </button>
                  ) : (
                    <span className="panel-meta">순차 추가 예정</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
