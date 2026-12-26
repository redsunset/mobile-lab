import type { LatencyBreakdownMetrics } from '../types/network';

interface LatencyBreakdownProps {
  breakdown: LatencyBreakdownMetrics;
}

export function LatencyBreakdown({ breakdown }: LatencyBreakdownProps) {
  const total = Math.max(breakdown.totalMs, 1);
  const pct = (ms: number) => `${Math.max(0, (ms / total) * 100).toFixed(1)}%`;

  return (
    <section className="panel" aria-label="구간별 지연 시간 분석">
      <div className="panel-header">
        <h2 className="panel-title">지연 시간 분석 (Waterfall)</h2>
        <span className="panel-meta">총 {breakdown.totalMs}ms</span>
      </div>

      <div className="waterfall-bar" aria-hidden="true">
        {breakdown.dnsMs > 0 && (
          <div
            className="wf-segment wf-dns"
            style={{ width: pct(breakdown.dnsMs) }}
            title={`DNS: ${breakdown.dnsMs}ms`}
          />
        )}
        {breakdown.tcpMs > 0 && (
          <div
            className="wf-segment wf-tcp"
            style={{ width: pct(breakdown.tcpMs) }}
            title={`TCP: ${breakdown.tcpMs}ms`}
          />
        )}
        {breakdown.tlsMs > 0 && (
          <div
            className="wf-segment wf-tls"
            style={{ width: pct(breakdown.tlsMs) }}
            title={`TLS: ${breakdown.tlsMs}ms`}
          />
        )}
        {breakdown.httpMs > 0 && (
          <div
            className="wf-segment wf-http"
            style={{ width: pct(breakdown.httpMs) }}
            title={`HTTP/App: ${breakdown.httpMs}ms`}
          />
        )}
      </div>

      <div className="waterfall-legend">
        <div className="wf-item">
          <span className="wf-label">
            <span className="wf-dot wf-dns" />
            DNS
          </span>
          <span className="wf-ms">{breakdown.dnsMs}ms</span>
        </div>
        <div className="wf-item">
          <span className="wf-label">
            <span className="wf-dot wf-tcp" />
            TCP
          </span>
          <span className="wf-ms">{breakdown.tcpMs}ms</span>
        </div>
        <div className="wf-item">
          <span className="wf-label">
            <span className="wf-dot wf-tls" />
            TLS
          </span>
          <span className="wf-ms">{breakdown.tlsMs}ms</span>
        </div>
        <div className="wf-item">
          <span className="wf-label">
            <span className="wf-dot wf-http" />
            HTTP
          </span>
          <span className="wf-ms">{breakdown.httpMs}ms</span>
        </div>
      </div>
    </section>
  );
}
