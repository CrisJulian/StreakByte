import type { LatchHotspot } from '../../../data/pcLabData';
import type { GpuSlotState } from '../../../types/streakbyte';

interface PcieLatchSvgProps {
  id?: string;
  latch: LatchHotspot;
  latchOpenDeg: number;
  gpuState: GpuSlotState;
  disabled?: boolean;
  onToggle: () => void;
}

export function PcieLatchSvg({
  id = 'pcie-x16-latch',
  latch,
  latchOpenDeg,
  gpuState,
  disabled = false,
  onToggle,
}: PcieLatchSvgProps) {
  const isOpen = gpuState.status === 'latch_open' || gpuState.status === 'placed_unseated';
  const isLockedByCard =
    gpuState.status === 'placed_unseated' ||
    gpuState.status === 'seated' ||
    gpuState.status === 'bracket_secured';
  const angle = isOpen ? latchOpenDeg : 0;
  const isDisabled = disabled || isLockedByCard;

  const ariaLabel =
    gpuState.status === 'latch_closed'
      ? 'Open PCIe latch'
      : gpuState.status === 'latch_open'
        ? 'Close PCIe latch'
        : 'PCIe latch locked';

  const fill =
    gpuState.status === 'seated' || gpuState.status === 'bracket_secured'
      ? '#34d399'
      : isOpen
        ? '#22d3ee'
        : '#cbd5e1';

  return (
    <g
      id={id}
      className="pcb-clip"
      data-latch-state={gpuState.status}
      data-angle={angle}
      role="button"
      tabIndex={isDisabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-disabled={isDisabled}
      style={{
        transform: `rotate(${angle}deg)`,
        transformBox: 'view-box',
        transformOrigin: `${latch.pivot.x}px ${latch.pivot.y}px`,
        cursor: isDisabled ? 'default' : 'pointer',
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!isDisabled) {
          onToggle();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          if (!isDisabled) {
            onToggle();
          }
        }
      }}
    >
      {/* Generous 44x44 touch hit target */}
      <rect x={latch.x} y={latch.y} width={latch.w} height={latch.h} fill="transparent" />
      <rect
        x={latch.pivot.x - 2}
        y={latch.pivot.y - 6}
        width={16}
        height={12}
        rx={2}
        fill={fill}
        stroke="#0b1020"
        strokeWidth="1.4"
      />
      <circle cx={latch.pivot.x} cy={latch.pivot.y} r={2.5} fill="#0b1020" />
    </g>
  );
}
