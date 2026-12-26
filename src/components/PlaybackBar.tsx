interface PlaybackBarProps {
  idPrefix: string;
  currentIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  onPrev: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
}

export function PlaybackBar({
  idPrefix,
  currentIndex,
  totalSteps,
  isPlaying,
  onPrev,
  onTogglePlay,
  onNext,
}: PlaybackBarProps) {
  return (
    <div className="playback-bar">
      <div className="btn-row">
        <button
          id={`${idPrefix}-step-prev`}
          type="button"
          className="btn btn-compact"
          onClick={onPrev}
          disabled={currentIndex <= 0}
        >
          이전 단계
        </button>
        <button
          id={`${idPrefix}-play-pause`}
          type="button"
          className="btn btn-compact"
          onClick={onTogglePlay}
        >
          {isPlaying ? '일시정지' : '다시 재생'}
        </button>
        <button
          id={`${idPrefix}-step-next`}
          type="button"
          className="btn btn-compact"
          onClick={onNext}
          disabled={currentIndex >= totalSteps - 1}
        >
          다음 단계
        </button>
      </div>
      <span className="playback-status">
        단계 {currentIndex + 1} / {totalSteps}
      </span>
    </div>
  );
}
