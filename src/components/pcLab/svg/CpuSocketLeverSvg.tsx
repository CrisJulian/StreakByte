import type { LeverHotspot } from '../../../data/pcLabData';
import type { CpuSocketState } from '../../../types/streakbyte';

interface CpuSocketLeverSvgProps {
  id?: string;
  hotspot: LeverHotspot;
  socketState: CpuSocketState;
  disabled?: boolean;
  onToggle: () => void;
}

export function CpuSocketLeverSvg({
  id = 'cpu-socket-lever',
  hotspot,
  socketState,
  disabled = false,
  onToggle,
}: CpuSocketLeverSvgProps) {
  const isUp = socketState === 'lever_up' || socketState === 'cpu_placed';
  const isLocked = socketState === 'locked';
  const angle = isUp ? 170 : 0;

  const ariaLabel =
    socketState === 'lever_down'
      ? 'Lift CPU socket lever'
      : socketState === 'lever_up'
        ? 'Lower CPU socket lever'
        : socketState === 'cpu_placed'
          ? 'Lock CPU socket lever'
          : 'CPU socket lever locked';

  const { pivot } = hotspot;
  const barX = pivot.x - 3;
  const barTopY = hotspot.y + 8;
  const barHeight = Math.max(24, pivot.y - barTopY);

  return (
    <g
      id={id}
      className="pcb-lever"
      data-state={socketState}
      data-angle={angle}
      role="button"
      tabIndex={disabled || isLocked ? -1 : 0}
      aria-label={ariaLabel}
      aria-disabled={disabled || isLocked}
      style={{
        transform: `rotate(${angle}deg)`,
        transformBox: 'view-box',
        transformOrigin: `${pivot.x}px ${pivot.y}px`,
        cursor: disabled || isLocked ? 'default' : 'pointer',
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled && !isLocked) {
          onToggle();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled && !isLocked) {
            onToggle();
          }
        }
      }}
    >
      {/* Generous invisible hit area for mouse and touch */}
      <rect
        x={hotspot.x}
        y={hotspot.y}
        width={hotspot.w}
        height={hotspot.h}
        fill="transparent"
      />
      {/* Lever rod */}
      <rect
        x={barX}
        y={barTopY}
        width={6}
        height={barHeight}
        rx={2}
        fill={isLocked ? '#34d399' : isUp ? '#22d3ee' : '#cbd5e1'}
        stroke="#0b1020"
        strokeWidth="1.5"
      />
      {/* Handle grip at tip */}
      <rect
        x={barX - 3}
        y={barTopY - 4}
        width={12}
        height={10}
        rx={2}
        fill={isLocked ? '#10b981' : '#38bdf8'}
        stroke="#0b1020"
        strokeWidth="1.5"
      />
      {/* Pivot pin */}
      <circle
        cx={pivot.x}
        cy={pivot.y}
        r={5}
        fill="#94a3b8"
        stroke="#0b1020"
        strokeWidth="1.5"
      />
    </g>
  );
}
