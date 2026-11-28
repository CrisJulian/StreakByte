import type { RamSlotId, RamSlotState } from '../../../types/streakbyte';

interface RamStickSvgProps {
  id?: string;
  slotId: RamSlotId;
  x: number;
  y: number;
  w: number;
  h: number;
  slotState: RamSlotState;
  holdProgress?: number;
}

const CUE_Y_OFFSETS: Record<RamSlotId, number> = {
  A1: -24,
  A2: -8,
  B1: 8,
  B2: 24,
};

export function RamStickSvg({
  id,
  slotId,
  x,
  y,
  w,
  h,
  slotState,
  holdProgress = 0,
}: RamStickSvgProps) {
  if (slotState !== 'placed_unseated' && slotState !== 'seated') {
    return null;
  }

  const isSeated = slotState === 'seated';
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ringR = 11;
  const circumference = 2 * Math.PI * ringR;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, holdProgress)));
  const cueY = cy + CUE_Y_OFFSETS[slotId];

  return (
    <g
      id={id ?? `ram-stick-${slotId.toLowerCase()}`}
      data-ram-state={slotState}
      transform={isSeated ? undefined : 'translate(0, -4)'}
      pointerEvents="none"
    >
      <rect
        x={x + 2}
        y={y + 3}
        width={w - 4}
        height={h - 6}
        rx={2}
        fill={isSeated ? '#10b981' : '#1e293b'}
        stroke={isSeated ? '#0b1020' : '#22d3ee'}
        strokeWidth={isSeated ? 1.5 : 2}
        strokeDasharray={isSeated ? undefined : '4 2'}
      />
      {!isSeated && (
        <rect
          className="pcb-ram-pulse"
          x={x}
          y={y + 1}
          width={w}
          height={h - 2}
          rx={3}
          fill="none"
          stroke="#22d3ee"
          strokeWidth={2.5}
        />
      )}
      {/* DDR5 heatspreader fins */}
      <rect x={x + 5} y={y + 12} width={w - 10} height={32} fill={isSeated ? '#047857' : '#334155'} />
      <rect x={x + 5} y={y + 52} width={w - 10} height={30} fill={isSeated ? '#047857' : '#334155'} />
      <rect x={x + 5} y={y + 90} width={w - 10} height={32} fill={isSeated ? '#047857' : '#334155'} />
      {/* Key notch indicator */}
      <rect x={x + 4} y={y + 46} width={w - 8} height={4} fill="#facc15" />
      {!isSeated && holdProgress <= 0 && (
        <g data-testid={`ram-press-cue-${slotId}`}>
          <rect
            x={cx - 38}
            y={cueY - 8}
            width={76}
            height={16}
            rx={3}
            fill="#0b1020"
            stroke="#22d3ee"
            strokeWidth="1.2"
          />
          <text
            x={cx}
            y={cueY + 3.5}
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
      {!isSeated && holdProgress > 0 && (
        <g>
          <circle cx={cx} cy={cy} r={ringR} fill="rgba(11, 16, 32, 0.85)" stroke="#334155" strokeWidth="2.5" />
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
