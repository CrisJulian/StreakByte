import type { MotherboardSlotData } from '../../../data/pcLabData';
import type { M2SlotState } from '../../../types/streakbyte';

interface M2SsdSvgProps {
  id?: string;
  slot: MotherboardSlotData;
  m2State: M2SlotState;
  holdProgress?: number;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
  onPressFlat?: () => void;
}

export function M2SsdSvg({
  id = 'm2-ssd-stick',
  slot,
  m2State,
  holdProgress = 0,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPressFlat,
}: M2SsdSvgProps) {
  if (m2State.status === 'screw_installed' || m2State.status === 'screw_removed') {
    return null;
  }

  const { x, y } = slot.position;
  const { w, h } = slot.size;
  const pivot = slot.hotspots.connector?.pivot ?? { x: x + w - 8, y: y + h / 2 };
  const angledDeg = slot.angledDeg ?? 28;
  const isAngled = m2State.status === 'ssd_angled';
  const isFlat = m2State.status === 'ssd_flat';
  const isSecured = m2State.status === 'secured';

  const angle = isAngled ? angledDeg : 0;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ringR = 11;
  const circumference = 2 * Math.PI * ringR;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, holdProgress)));

  return (
    <g
      id={id}
      className="pcb-m2-ssd"
      data-m2-status={m2State.status}
      data-angle={angle}
      pointerEvents={isAngled ? 'auto' : 'none'}
      onPointerDown={isAngled ? onPointerDown : undefined}
      onPointerUp={isAngled ? onPointerUp : undefined}
      onPointerCancel={isAngled ? onPointerCancel : undefined}
      onClick={
        isAngled && onPressFlat
          ? (e) => {
              e.stopPropagation();
              onPressFlat();
            }
          : undefined
      }
      style={{
        transform: `rotate(${angle}deg)`,
        transformBox: 'view-box',
        transformOrigin: `${pivot.x}px ${pivot.y}px`,
        cursor: isAngled ? 'pointer' : undefined,
      }}
    >
      <rect
        x={x + 12}
        y={y + 2}
        width={w - 18}
        height={h - 4}
        rx={2}
        fill={isSecured ? '#0f766e' : '#1e293b'}
        stroke={isSecured ? '#0b1020' : isFlat ? '#f59e0b' : '#22d3ee'}
        strokeWidth={isSecured ? 1.5 : 2}
        strokeDasharray={isSecured ? undefined : '4 2'}
      />
      {isAngled && (
        <rect
          className="pcb-ram-pulse"
          x={x + 10}
          y={y}
          width={w - 14}
          height={h}
          rx={3}
          fill="none"
          stroke="#22d3ee"
          strokeWidth={2.5}
        />
      )}
      {/* NVMe controller + NAND packages */}
      <rect x={x + 42} y={y + 5} width={34} height={h - 10} rx={1} fill="#334155" />
      <rect x={x + 84} y={y + 5} width={44} height={h - 10} rx={1} fill="#334155" />
      <rect x={x + 136} y={y + 5} width={40} height={h - 10} rx={1} fill="#334155" />
      {/* Gold M-key edge connector */}
      <rect x={x + w - 12} y={y + 4} width={6} height={h - 8} fill="#facc15" />
      {/* Standoff semi-circle notch at far end */}
      <circle cx={x + 12} cy={cy} r={3.5} fill="#0b1020" />

      {isAngled && holdProgress <= 0 && (
        <g data-testid="m2-press-cue">
          <rect
            x={cx - 34}
            y={cy - 24}
            width={68}
            height={16}
            rx={3}
            fill="#0b1020"
            stroke="#22d3ee"
            strokeWidth="1.2"
          />
          <text
            x={cx}
            y={cy - 12.5}
            style={{
              font: '700 8.5px var(--mono)',
              fill: '#22d3ee',
              stroke: 'none',
              textAnchor: 'middle',
            }}
          >
            Press flat
          </text>
        </g>
      )}

      {isAngled && holdProgress > 0 && (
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
