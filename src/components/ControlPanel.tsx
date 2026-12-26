import type { LoadBalancerStrategy, NetworkSimConfig } from '../types/network';

interface ControlPanelProps {
  config: NetworkSimConfig;
  isPlaying: boolean;
  onChange: (next: NetworkSimConfig) => void;
  onSendRequest: () => void;
  onResetDefaults: () => void;
}

export function ControlPanel({
  config,
  isPlaying,
  onChange,
  onSendRequest,
  onResetDefaults,
}: ControlPanelProps) {
  const update = <K extends keyof NetworkSimConfig>(
    key: K,
    value: NetworkSimConfig[K]
  ) => {
    onChange({ ...config, [key]: value });
  };

  const setStrategy = (strategy: LoadBalancerStrategy) => {
    update('lbStrategy', strategy);
  };

  return (
    <section className="panel" aria-label="네트워크 환경 설정">
      <div className="panel-header">
        <h2 className="panel-title">네트워크 환경 조작</h2>
        <button
          id="btn-reset-config"
          type="button"
          className="btn btn-compact"
          onClick={onResetDefaults}
        >
          기본값
        </button>
      </div>

      <div className="control-group">
        <button
          id="btn-send-request"
          type="button"
          className="btn btn-primary"
          onClick={onSendRequest}
        >
          {isPlaying ? '새 요청 다시 보내기' : '요청 보내기 · POST /coupons/claim'}
        </button>

        {/* Latency Slider */}
        <div className="field-block">
          <div className="field-top">
            <label htmlFor="slider-latency" className="field-label">
              기본 편도 지연시간 (Latency)
            </label>
            <span className="field-value">{config.baseLatencyMs}ms</span>
          </div>
          <input
            id="slider-latency"
            className="range-input"
            type="range"
            min={10}
            max={180}
            step={5}
            value={config.baseLatencyMs}
            onChange={(e) => update('baseLatencyMs', Number(e.target.value))}
          />
        </div>

        {/* Packet Loss Slider */}
        <div className="field-block">
          <div className="field-top">
            <label htmlFor="slider-loss" className="field-label">
              패킷 손실률 (Packet Loss)
            </label>
            <span className="field-value">{config.packetLossPct}%</span>
          </div>
          <input
            id="slider-loss"
            className="range-input"
            type="range"
            min={0}
            max={60}
            step={5}
            value={config.packetLossPct}
            onChange={(e) => update('packetLossPct', Number(e.target.value))}
          />
          <button
            id="toggle-force-drop-syn"
            type="button"
            className={`toggle-btn ${config.forceDropSyn ? 'is-down' : ''}`}
            onClick={() => update('forceDropSyn', !config.forceDropSyn)}
            aria-pressed={config.forceDropSyn}
          >
            <span className="toggle-title">첫 TCP SYN 강제 드롭 (결정론적 재전송)</span>
            <span className="toggle-state">
              {config.forceDropSyn ? 'ON · 첫 SYN 100% 유실' : 'OFF · 확률 손실만 적용'}
            </span>
          </button>
        </div>

        {/* Protocol Toggles */}
        <div className="field-block">
          <span className="field-label">프로토콜 옵션</span>
          <div className="toggle-grid">
            <button
              id="toggle-dns-cache"
              type="button"
              className={`toggle-btn ${config.dnsCached ? 'is-on' : ''}`}
              onClick={() => update('dnsCached', !config.dnsCached)}
              aria-pressed={config.dnsCached}
            >
              <span className="toggle-title">DNS 캐시</span>
              <span className="toggle-state">
                {config.dnsCached ? 'HIT (1ms)' : 'MISS (외부 조회)'}
              </span>
            </button>

            <button
              id="toggle-tls"
              type="button"
              className={`toggle-btn ${config.useTls ? 'is-on' : ''}`}
              onClick={() => update('useTls', !config.useTls)}
              aria-pressed={config.useTls}
            >
              <span className="toggle-title">HTTPS / TLS 1.3</span>
              <span className="toggle-state">
                {config.useTls ? 'ON (암호화)' : 'OFF (평문 HTTP)'}
              </span>
            </button>
          </div>
        </div>

        {/* Upstream Server Health */}
        <div className="field-block">
          <span className="field-label">앱 서버 상태 (장애 주입)</span>
          <div className="toggle-grid">
            <button
              id="toggle-server-a"
              type="button"
              className={`toggle-btn ${
                config.serverAHealthy ? 'is-on' : 'is-down'
              }`}
              onClick={() => update('serverAHealthy', !config.serverAHealthy)}
              aria-pressed={config.serverAHealthy}
            >
              <span className="toggle-title">App Server A</span>
              <span className="toggle-state">
                {config.serverAHealthy ? 'UP · 정상' : 'DOWN · 장애'}
              </span>
            </button>

            <button
              id="toggle-server-b"
              type="button"
              className={`toggle-btn ${
                config.serverBHealthy ? 'is-on' : 'is-down'
              }`}
              onClick={() => update('serverBHealthy', !config.serverBHealthy)}
              aria-pressed={config.serverBHealthy}
            >
              <span className="toggle-title">App Server B</span>
              <span className="toggle-state">
                {config.serverBHealthy ? 'UP · 정상' : 'DOWN · 장애'}
              </span>
            </button>
          </div>
        </div>

        {/* Load Balancer Strategy */}
        <div className="field-block">
          <span className="field-label">로드밸런서 라우팅 전략</span>
          <div className="segment-control" role="radiogroup" aria-label="로드밸런서 전략">
            <button
              id="lb-strategy-rr"
              type="button"
              role="radio"
              aria-checked={config.lbStrategy === 'round-robin'}
              className={`segment-option ${
                config.lbStrategy === 'round-robin' ? 'selected' : ''
              }`}
              onClick={() => setStrategy('round-robin')}
            >
              단순 Round-Robin
            </button>
            <button
              id="lb-strategy-failover"
              type="button"
              role="radio"
              aria-checked={config.lbStrategy === 'health-failover'}
              className={`segment-option ${
                config.lbStrategy === 'health-failover' ? 'selected' : ''
              }`}
              onClick={() => setStrategy('health-failover')}
            >
              Health Check 페일오버
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
