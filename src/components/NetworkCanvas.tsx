import type {
  NetworkHopEvent,
  NetworkNodeId,
  NetworkSimConfig,
  ProtocolPhase,
} from '../types/network';

interface NetworkCanvasProps {
  config: NetworkSimConfig;
  activeEvent: NetworkHopEvent | null;
  progressRatio: number; // 0 to 1 animation along current hop
}

interface NodePosition {
  id: NetworkNodeId;
  x: number;
  y: number;
  title: string;
  subtitle: string;
}

const NODES: Record<NetworkNodeId, NodePosition> = {
  browser: {
    id: 'browser',
    x: 88,
    y: 150,
    title: 'Browser',
    subtitle: 'Client',
  },
  dns: {
    id: 'dns',
    x: 265,
    y: 56,
    title: 'DNS',
    subtitle: 'UDP :53',
  },
  lb: {
    id: 'lb',
    x: 330,
    y: 150,
    title: 'Load Balancer',
    subtitle: '203.0.113.42',
  },
  'server-a': {
    id: 'server-a',
    x: 552,
    y: 88,
    title: 'App Server A',
    subtitle: '10.0.1.11',
  },
  'server-b': {
    id: 'server-b',
    x: 552,
    y: 212,
    title: 'App Server B',
    subtitle: '10.0.1.12',
  },
};

const LINKS: Array<[NetworkNodeId, NetworkNodeId]> = [
  ['browser', 'dns'],
  ['browser', 'lb'],
  ['lb', 'server-a'],
  ['lb', 'server-b'],
];

const PHASE_COLOR: Record<ProtocolPhase, string> = {
  DNS: 'hsl(198, 72%, 38%)',
  TCP: 'hsl(217, 76%, 46%)',
  TLS: 'hsl(160, 66%, 34%)',
  HTTP: 'hsl(34, 84%, 42%)',
  ERROR: 'hsl(354, 72%, 48%)',
};

export function NetworkCanvas({
  config,
  activeEvent,
  progressRatio,
}: NetworkCanvasProps) {
  const fromNode = activeEvent ? NODES[activeEvent.from] : null;
  const toNode = activeEvent ? NODES[activeEvent.to] : null;

  // If packet is dropped, stop traveling at 58% of the link
  const clampedT = activeEvent?.dropped
    ? Math.min(progressRatio, 0.58)
    : progressRatio;

  const packetX =
    fromNode && toNode
      ? fromNode.x + (toNode.x - fromNode.x) * clampedT
      : null;
  const packetY =
    fromNode && toNode
      ? fromNode.y + (toNode.y - fromNode.y) * clampedT
      : null;

  const packetColor = activeEvent
    ? activeEvent.dropped
      ? PHASE_COLOR.ERROR
      : PHASE_COLOR[activeEvent.phase]
    : PHASE_COLOR.TCP;

  const isLinkActive = (a: NetworkNodeId, b: NetworkNodeId) => {
    if (!activeEvent) return false;
    return (
      (activeEvent.from === a && activeEvent.to === b) ||
      (activeEvent.from === b && activeEvent.to === a)
    );
  };

  return (
    <div className="canvas-wrapper" role="img" aria-label="네트워크 패킷 흐름 토폴로지">
      <svg
        className="topology-svg"
        viewBox="0 0 650 280"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Network Links */}
        {LINKS.map(([a, b]) => {
          const na = NODES[a];
          const nb = NODES[b];
          const active = isLinkActive(a, b);
          const isDnsLink = a === 'dns' || b === 'dns';

          return (
            <line
              key={`${a}-${b}`}
              x1={na.x}
              y1={na.y}
              x2={nb.x}
              y2={nb.y}
              stroke={active ? packetColor : 'hsl(220, 14%, 82%)'}
              strokeWidth={active ? 3 : 2}
              strokeDasharray={isDnsLink ? '5 5' : undefined}
              strokeLinecap="round"
            />
          );
        })}

        {/* Nodes */}
        {Object.values(NODES).map((node) => {
          const isDown =
            (node.id === 'server-a' && !config.serverAHealthy) ||
            (node.id === 'server-b' && !config.serverBHealthy);

          const isActiveNode =
            activeEvent?.from === node.id || activeEvent?.to === node.id;

          const fill = isDown ? 'hsl(354, 80%, 96%)' : '#ffffff';
          const stroke = isDown
            ? 'hsl(354, 72%, 52%)'
            : isActiveNode
              ? packetColor
              : 'hsl(220, 14%, 78%)';

          return (
            <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
              <rect
                x={-68}
                y={-30}
                width={136}
                height={60}
                rx={10}
                fill={fill}
                stroke={stroke}
                strokeWidth={isActiveNode || isDown ? 2 : 1.25}
              />
              <text
                x={0}
                y={-5}
                textAnchor="middle"
                fontSize="13"
                fontWeight="600"
                fill="hsl(222, 28%, 14%)"
              >
                {node.title}
              </text>
              <text
                x={0}
                y={14}
                textAnchor="middle"
                fontSize="10.5"
                fontFamily="JetBrains Mono, monospace"
                fill={isDown ? 'hsl(354, 72%, 44%)' : 'hsl(220, 13%, 44%)'}
              >
                {isDown ? 'DOWN (장애)' : node.subtitle}
              </text>
            </g>
          );
        })}

        {/* Self-loop indicator for local DNS cache hit */}
        {activeEvent &&
          activeEvent.from === activeEvent.to &&
          fromNode && (
            <g transform={`translate(${fromNode.x}, ${fromNode.y - 44})`}>
              <rect
                x={-48}
                y={-12}
                width={96}
                height={24}
                rx={12}
                fill={packetColor}
              />
              <text
                x={0}
                y={4}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
                fill="#ffffff"
              >
                {activeEvent.badge}
              </text>
            </g>
          )}

        {/* Animated Packet traveling along active link */}
        {activeEvent &&
          activeEvent.from !== activeEvent.to &&
          packetX !== null &&
          packetY !== null && (
            <g transform={`translate(${packetX}, ${packetY})`}>
              <circle r={9} fill={packetColor} />
              {activeEvent.dropped ? (
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill="#ffffff"
                >
                  ×
                </text>
              ) : (
                <circle r={3.5} fill="#ffffff" />
              )}
              <g transform="translate(0, -22)">
                <rect
                  x={-46}
                  y={-11}
                  width={92}
                  height={20}
                  rx={6}
                  fill="hsl(222, 28%, 14%)"
                />
                <text
                  x={0}
                  y={2.5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#ffffff"
                >
                  {activeEvent.dropped ? 'PACKET DROP' : activeEvent.badge}
                </text>
              </g>
            </g>
          )}
      </svg>
    </div>
  );
}
