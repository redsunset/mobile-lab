import { useState } from 'react';
import { INTERVIEW_CHEATSHEET } from '../data/interviewCheatsheet';

interface InterviewCheatsheetModalProps {
  totalCompleted: number;
  totalMissions: number;
  onClose: () => void;
}

export function InterviewCheatsheetModal({
  totalCompleted,
  totalMissions,
  onClose,
}: InterviewCheatsheetModalProps) {
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());

  const toggleCard = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const revealAll = () => {
    setRevealedIds(new Set(INTERVIEW_CHEATSHEET.map((q) => q.id)));
  };

  const hideAll = () => {
    setRevealedIds(new Set());
  };

  const allMissionsDone = totalCompleted === totalMissions;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="CS 기술면접 핵심 치트시트"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h2 className="panel-title">CS · 백엔드 기술면접 치트시트</h2>
            <p className="modal-sub">
              {allMissionsDone
                ? '축하합니다! 15개 미션을 모두 완주했습니다. 이제 내 언어로 면접 질문에 답해보세요.'
                : `현재 미션 진척도 ${totalCompleted}/${totalMissions} · 질문을 탭해 핵심 답변을 확인하세요.`}
            </p>
          </div>
          <button
            id="btn-close-cheatsheet"
            type="button"
            className="btn btn-compact"
            onClick={onClose}
          >
            닫기
          </button>
        </div>

        <div className="modal-toolbar">
          <button
            id="btn-reveal-all"
            type="button"
            className="header-action-btn"
            onClick={revealAll}
          >
            모두 펼치기
          </button>
          <button
            id="btn-hide-all"
            type="button"
            className="header-action-btn"
            onClick={hideAll}
          >
            모두 접기 (자가 점검)
          </button>
        </div>

        <div className="cheatsheet-list">
          {INTERVIEW_CHEATSHEET.map((card) => {
            const open = revealedIds.has(card.id);
            return (
              <div key={card.id} className="cheat-card">
                <button
                  id={`cheat-toggle-${card.id}`}
                  type="button"
                  className="cheat-question-btn"
                  onClick={() => toggleCard(card.id)}
                  aria-expanded={open}
                >
                  <span className="cheat-stage">{card.stageLabel}</span>
                  <span className="cheat-q-text">{card.question}</span>
                  <span className="cheat-arrow">{open ? '−' : '+'}</span>
                </button>

                {open && (
                  <div className="cheat-answer-body">
                    <p className="cheat-answer-text">{card.answer}</p>
                    <div className="cheat-keywords">
                      {card.keywords.map((kw) => (
                        <span key={kw} className="cheat-kw">
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
