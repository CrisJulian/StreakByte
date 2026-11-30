import { useState } from 'react';

export const SOCKET_FRAME_IMAGE_HREF = '/art/pc-lab/cpu-socket-frame.webp';
export const SOCKET_LID_IMAGE_HREF = '/art/pc-lab/socket-load-plate-lid.webp';

interface CpuSocketFrameSvgProps {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CpuSocketPlateClosedSvgProps {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  locked: boolean;
}

const TORX_COORDS = [
  { x: 10, y: 10 },
  { x: 140, y: 10 },
  { x: 10, y: 124 },
  { x: 140, y: 124 },
];

export function CpuSocketFrameSvg({
  id = 'cpu-socket-frame',
  x,
  y,
  w,
  h,
}: CpuSocketFrameSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <g id={id} data-art="cpu-socket-frame" pointerEvents="none">
        <image
          id="cpu-socket-frame-image"
          href={SOCKET_FRAME_IMAGE_HREF}
          x={x}
          y={y}
          width={w}
          height={h}
          preserveAspectRatio="xMidYMid meet"
          onError={() => setImgFailed(true)}
        />
      </g>
    );
  }

  const sx = w / 150;
  const sy = h / 134;
  return (
    <g id={id} data-art="cpu-socket-frame" pointerEvents="none">
      <g transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>
        <path
          d="M2 2 H148 V132 H2 Z M20 16 V118 H130 V16 Z"
          fill="var(--pc-slate-base)"
          fillRule="evenodd"
          stroke="var(--pc-ink)"
          strokeWidth="2"
        />
        {TORX_COORDS.map((pt) => (
          <g key={`frame-torx-${pt.x}-${pt.y}`}>
            <circle cx={pt.x} cy={pt.y} r={4.5} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.2" />
            <circle cx={pt.x} cy={pt.y} r={1.8} fill="var(--pc-ink)" />
          </g>
        ))}
      </g>
    </g>
  );
}

export function CpuSocketPlateClosedSvg({
  id = 'cpu-socket-plate-closed',
  x,
  y,
  w,
  h,
  locked,
}: CpuSocketPlateClosedSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <g
        id={id}
        data-variant={locked ? 'closed-locked' : 'closed'}
        data-lid-state="closed"
        pointerEvents="none"
      >
        <image
          id="cpu-socket-lid-image"
          href={SOCKET_LID_IMAGE_HREF}
          x={x}
          y={y}
          width={w}
          height={h}
          preserveAspectRatio="xMidYMid meet"
          onError={() => setImgFailed(true)}
        />
      </g>
    );
  }

  const sx = w / 150;
  const sy = h / 134;

  if (locked) {
    // Clamped stainless-steel ILM retention frame holding seated CPU (central IHS window open)
    return (
      <g id={id} data-variant="closed-locked" pointerEvents="none">
        <g transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>
          {/* Perimeter ILM bezel leaving CPU IHS (25..125, 17..117) unobstructed */}
          <path
            d="M4 3 H146 V131 H4 Z M26 22 V112 H124 V22 Z"
            fill="var(--pc-metal-base)"
            fillRule="evenodd"
            stroke="var(--pc-ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* 2-step cel highlight (top & left edge) */}
          <path
            d="M5 4 H145 V8 H9 V130 H5 Z"
            fill="var(--pc-metal-bright)"
          />
          {/* 2-step cel shadow (bottom & right inner lip) */}
          <path
            d="M142 8 H145 V130 H9 V126 H142 Z"
            fill="var(--pc-metal-mid)"
          />
          {/* Re-stroke inner IHS opening cleanly */}
          <rect
            x={26}
            y={22}
            width={98}
            height={90}
            fill="none"
            stroke="var(--pc-ink)"
            strokeWidth="1.4"
          />
          {/* 4 pressure-shoulder clamping tabs */}
          <rect x={16} y={2} width={28} height={9} rx={1.5} fill="var(--pc-metal-bright)" stroke="var(--pc-ink)" strokeWidth="1.3" />
          <rect x={106} y={2} width={28} height={9} rx={1.5} fill="var(--pc-metal-bright)" stroke="var(--pc-ink)" strokeWidth="1.3" />
          <rect x={16} y={123} width={28} height={9} rx={1.5} fill="var(--pc-metal-mid)" stroke="var(--pc-ink)" strokeWidth="1.3" />
          <rect x={106} y={123} width={28} height={9} rx={1.5} fill="var(--pc-metal-mid)" stroke="var(--pc-ink)" strokeWidth="1.3" />
          {/* Top hinge tongue & bottom cam latch tab */}
          <rect x={54} y={2} width={42} height={8} rx={1} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.3" />
          <rect x={58} y={124} width={34} height={8} rx={1} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.3" />
          {/* Corner Torx retention bosses */}
          {TORX_COORDS.map((pt) => (
            <g key={`lock-torx-${pt.x}-${pt.y}`}>
              <circle cx={pt.x} cy={pt.y} r={4.5} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.2" />
              <circle cx={pt.x} cy={pt.y} r={1.8} fill="var(--pc-ink)" />
            </g>
          ))}
        </g>
      </g>
    );
  }

  return (
    <g id={id} data-variant="closed">
      <rect className="sh" x={x} y={y} width={w} height={h} />
      <g transform={`translate(${x} ${y}) scale(${sx} ${sy})`} pointerEvents="none">
        {/* Outer AM5 backplate carrier flange */}
        <rect
          x={2}
          y={2}
          width={146}
          height={130}
          rx={4}
          fill="var(--pc-slate-base)"
          stroke="var(--pc-ink)"
          strokeWidth="2"
        />
        <path d="M4 4 H146 V9 H7 V130 H4 Z" fill="var(--pc-slate-light)" />
        <path d="M144 8 H146 V130 H8 V126 H144 Z" fill="var(--pc-slate-dark)" />

        {/* Closed stainless-steel stamped load plate */}
        <rect
          x={14}
          y={10}
          width={122}
          height={114}
          rx={4}
          fill="var(--pc-metal-base)"
          stroke="var(--pc-ink)"
          strokeWidth="2"
        />
        {/* 2-step cel highlight & shadow bands */}
        <path d="M16 12 H134 V17 H19 V122 H16 Z" fill="var(--pc-metal-bright)" />
        <path d="M131 16 H134 V122 H19 V118 H131 Z" fill="var(--pc-metal-mid)" />

        {/* Top hinge knuckle & bottom retention catch */}
        <rect x={48} y={4} width={54} height={9} rx={1.5} fill="var(--pc-metal-mid)" stroke="var(--pc-ink)" strokeWidth="1.4" />
        <rect x={58} y={120} width={34} height={9} rx={1.5} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.4" />

        {/* Stamped structural ribs */}
        <line x1={22} y1={32} x2={30} y2={32} stroke="var(--pc-ink)" strokeWidth="1.3" />
        <line x1={22} y1={102} x2={30} y2={102} stroke="var(--pc-ink)" strokeWidth="1.3" />
        <line x1={120} y1={32} x2={128} y2={32} stroke="var(--pc-ink)" strokeWidth="1.3" />
        <line x1={120} y1={102} x2={128} y2={102} stroke="var(--pc-ink)" strokeWidth="1.3" />

        {/* Central recessed inspection window */}
        <rect
          x={37}
          y={29}
          width={76}
          height={76}
          rx={3}
          fill="var(--pc-cavity)"
          stroke="var(--pc-ink)"
          strokeWidth="1.5"
        />
        <rect
          x={42}
          y={34}
          width={66}
          height={66}
          rx={2}
          fill="none"
          stroke="var(--pc-slate-light)"
          strokeWidth="1.2"
        />

        {/* Corner Torx screws */}
        {TORX_COORDS.map((pt) => (
          <g key={`closed-torx-${pt.x}-${pt.y}`}>
            <circle cx={pt.x} cy={pt.y} r={4.5} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.2" />
            <circle cx={pt.x} cy={pt.y} r={1.8} fill="var(--pc-ink)" />
          </g>
        ))}

        {/* Neutral pin-1 alignment triangle (bottom-left) */}
        <polygon
          points="10,124 24,124 10,110"
          fill="var(--pc-key-mark)"
          stroke="var(--pc-ink)"
          strokeWidth="1.2"
        />
      </g>
    </g>
  );
}
