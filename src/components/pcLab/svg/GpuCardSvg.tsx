import type { MotherboardSlotData } from '../../../data/pcLabData';
import type { GpuSlotState } from '../../../types/streakbyte';

interface GpuCardSvgProps {
  id?: string;
  slot: MotherboardSlotData;
  gpuState: GpuSlotState;
  holdProgress?: number;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
  onSeat?: () => void;
}

export function GpuCardSvg({
  id = 'gpu-card-installed',
  slot,
  gpuState,
  holdProgress = 0,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onSeat,
}: GpuCardSvgProps) {
  if (gpuState.status === 'latch_closed' || gpuState.status === 'latch_open') {
    return null;
  }

  const { x, y } = slot.position;
  const { w, h } = slot.size;
  const isUnseated = gpuState.status === 'placed_unseated';
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ringR = 12;
  const circumference = 2 * Math.PI * ringR;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, holdProgress)));

  return (
    <g
      id={id}
      data-gpu-status={gpuState.status}
      transform={isUnseated ? 'translate(0, -5)' : undefined}
      pointerEvents={isUnseated ? 'auto' : 'none'}
      style={{ cursor: isUnseated ? 'pointer' : undefined }}
      onPointerDown={isUnseated ? onPointerDown : undefined}
      onPointerUp={isUnseated ? onPointerUp : undefined}
      onPointerCancel={isUnseated ? onPointerCancel : undefined}
      onClick={
        isUnseated && onSeat
          ? (e) => {
              e.stopPropagation();
              onSeat();
            }
          : undefined
      }
    >
      <rect
        x={x + 4}
        y={y - 3}
        width={w - 12}
        height={h + 6}
        rx={2}
        fill={isUnseated ? '#1e293b' : '#475569'}
        stroke={isUnseated ? '#22d3ee' : '#0b1020'}
        strokeWidth={isUnseated ? 2 : 1.5}
        strokeDasharray={isUnseated ? '4 2' : undefined}
      />
      {isUnseated && (
        <rect
          className="pcb-ram-pulse"
          x={x + 2}
          y={y - 5}
          width={w - 8}
          height={h + 10}
          rx={3}
          fill="none"
          stroke="#22d3ee"
          strokeWidth={2.5}
        />
      )}
      {/* Shroud cooling vents + PCIe gold fingers */}
      <rect x={x + 18} y={y + 2} width={96} height={h - 4} rx={1} fill="#334155" />
      <rect x={x + 124} y={y + 2} width={96} height={h - 4} rx={1} fill="#334155" />
      <rect x={x + 230} y={y + 2} width={68} height={h - 4} rx={1} fill="#334155" />
      <rect x={x + 14} y={y + h - 1} width={w - 32} height={3} fill="#facc15" />

      {isUnseated && holdProgress <= 0 && (
        <g data-testid="gpu-press-cue" pointerEvents="none">
          <rect
            x={cx - 38}
            y={cy - 25}
            width={76}
            height={16}
            rx={3}
            fill="#0b1020"
            stroke="#22d3ee"
            strokeWidth="1.2"
          />
          <text
            x={cx}
            y={cy - 13.5}
            style={{
              font: '700 8.5px var(--mono)',
              fill: '#22d3ee',
              stroke: 'none',
              textAnchor: 'middle',
            }}
          >
            Press to seat
          </text>
        </g>
      )}

      {isUnseated && holdProgress > 0 && (
        <g pointerEvents="none">
          <circle
            cx={cx}
            cy={cy}
            r={ringR}
            fill="rgba(11, 16, 32, 0.85)"
            stroke="#334155"
            strokeWidth="2.5"
          />
          <circle
            cx={cx}
            cy={cy}
            r={ringR}
            fill="none"
            stroke="#22d3ee"
            strokeWidth="2.5"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        </g>
      )}
    </g>
  );
}
