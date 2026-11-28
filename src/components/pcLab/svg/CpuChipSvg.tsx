import type { CpuRotation } from '../../../types/streakbyte';

interface CpuChipSvgProps {
  id?: string;
  x: number;
  y: number;
  size: number;
  socket: string;
  rotation: CpuRotation;
  ghost?: boolean;
}

export function CpuChipSvg({
  id,
  x,
  y,
  size,
  socket,
  rotation,
  ghost = false,
}: CpuChipSvgProps) {
  const isAm5 = socket.toUpperCase() === 'AM5';
  const substrateFill = isAm5 ? '#0e7490' : '#b45309';
  const ihsFill = isAm5 ? '#cbd5e1' : '#fde68a';
  const accentFill = isAm5 ? '#22d3ee' : '#f59e0b';
  const inset = Math.round(size * 0.14);
  const ihsSize = size - inset * 2;
  const cx = x + size / 2;
  const cy = y + size / 2;

  return (
    <g
      id={id ?? `cpu-chip-${socket.toLowerCase()}`}
      className="pcb-cpu-rot"
      opacity={ghost ? 0.58 : 1}
      pointerEvents="none"
      style={{
        transform: `rotate(${rotation}deg)`,
        transformBox: 'fill-box',
        transformOrigin: 'center',
      }}
    >
      {/* CPU PCB substrate */}
      <rect
        x={x}
        y={y}
        width={size}
        height={size}
        rx={4}
        fill={substrateFill}
        stroke="#0b1020"
        strokeWidth="2"
      />
      {/* Heat spreader (IHS) */}
      <rect
        x={x + inset}
        y={y + inset}
        width={ihsSize}
        height={ihsSize}
        rx={4}
        fill={ihsFill}
        stroke="#0b1020"
        strokeWidth="1.5"
      />
      {/* Corner alignment triangle (bottom-left at 0° rotation) */}
      <polygon
        points={`${x + 6},${y + size - 6} ${x + 20},${y + size - 6} ${x + 6},${y + size - 20}`}
        fill={accentFill}
        stroke="#0b1020"
        strokeWidth="1"
      />
      {/* Socket silkscreen */}
      <text
        x={cx}
        y={cy + 4}
        textAnchor="middle"
        style={{
          font: `700 ${Math.max(8, Math.round(size * 0.14))}px var(--mono)`,
          fill: '#0b1020',
          stroke: 'none',
        }}
      >
        {socket}
      </text>
    </g>
  );
}
