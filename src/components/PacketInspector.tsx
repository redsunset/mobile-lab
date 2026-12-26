import type { NetworkHopEvent } from '../types/network';

interface PacketInspectorProps {
  events: NetworkHopEvent[];
  currentStepIndex: number;
  selectedIndex: number;
  onSelectEvent: (index: number) => void;
}

export function PacketInspector({
  events,
  currentStepIndex,
  selectedIndex,
  onSelectEvent,
}: PacketInspectorProps) {
  const selectedEvent = events[selectedIndex] ?? events[0] ?? null;

  return (
    <section className="panel" aria-label="패킷 타임라인 및 상세 분석">
      <div className="panel-header">
        <h2 className="panel-title">패킷 타임라인 & 헤더 분석기</h2>
        <span className="panel-meta">단계를 탭해 상세 확인</span>
      </div>

      <div className="timeline-list">
        {events.map((evt) => {
          const isSelected = evt.index === selectedIndex;
          const isFuture = evt.index > currentStepIndex;
          return (
            <button
              key={evt.id}
              id={`hop-row-${evt.index}`}
              type="button"
              className={`timeline-row ${isSelected ? 'selected' : ''} ${
                isFuture ? 'future' : ''
              }`}
              onClick={() => onSelectEvent(evt.index)}
            >
              <span className="timeline-left">
                <span className={`phase-tag phase-${evt.phase}`}>
                  {evt.phase}
                </span>
                <span className="timeline-label">{evt.label}</span>
              </span>
              <span className="timeline-right">
                {evt.dropped && <span className="drop-pill">DROP</span>}
                {evt.retransmission && !evt.dropped && (
                  <span className="retry-pill">재전송</span>
                )}
                <span>+{evt.durationMs}ms</span>
              </span>
            </button>
          );
        })}
      </div>

      {selectedEvent && (
        <div className="inspector-box">
          <h3 className="inspector-heading">
            #{selectedEvent.index + 1} · {selectedEvent.label}
          </h3>
          <p className="inspector-explain">{selectedEvent.explanation}</p>

          <table className="header-table">
            <tbody>
              {selectedEvent.headers.map((h) => (
                <tr key={h.key}>
                  <td className="header-key">{h.key}</td>
                  <td className="header-val">{h.value}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="cs-tip">
            <strong>CS 핵심 포인트:</strong> {selectedEvent.csTip}
          </div>
        </div>
      )}
    </section>
  );
}
