import type { ClipHotspot } from '../../../data/pcLabData';
import type { RamSlotId, RamSlotState } from '../../../types/streakbyte';

interface RamSlotClipsSvgProps {
  id?: string;
  slotId: RamSlotId;
  topClip: ClipHotspot;
  bottomClip: ClipHotspot;
  slotState: RamSlotState;
  disabled?: boolean;
  onToggle: () => void;
}

export function RamSlotClipsSvg({
  id,
  slotId,
  topClip,
  bottomClip,
  slotState,
  disabled = false,
  onToggle,
}: RamSlotClipsSvgProps) {
  const isOpen = slotState === 'clips_open' || slotState === 'placed_unseated';
  const isLockedByStick = slotState === 'placed_unseated' || slotState === 'seated';
  const topAngle = isOpen ? -38 : 0;
  const bottomAngle = isOpen ? 38 : 0;
  const isDisabled = disabled || isLockedByStick;

  const topAriaLabel =
    slotState === 'clips_closed'
      ? `Open RAM slot ${slotId} clips`
      : slotState === 'clips_open'
        ? `Close RAM slot ${slotId} clips`
        : `RAM slot ${slotId} clips locked`;

  const bottomAriaLabel =
    slotState === 'clips_closed'
      ? `Open RAM slot ${slotId} bottom clip`
      : slotState === 'clips_open'
        ? `Close RAM slot ${slotId} bottom clip`
        : `RAM slot ${slotId} bottom clip locked`;

  const fill =
    slotState === 'seated'
      ? '#34d399'
      : isOpen
        ? '#22d3ee'
        : '#cbd5e1';

  const handleToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isDisabled) {
      onToggle();
    }
  };

  const handleToggleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (!isDisabled) {
        onToggle();
      }
    }
  };

  return (
    <g
      id={id ?? `ram-clips-${slotId.toLowerCase()}`}
      data-slot-clips={slotId}
      data-state={slotState}
    >
      {/* Top latch */}
      <g
        className="pcb-clip"
        data-clip="top"
        data-angle={topAngle}
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-label={topAriaLabel}
        aria-disabled={isDisabled}
        style={{
          transform: `rotate(${topAngle}deg)`,
          transformBox: 'view-box',
          transformOrigin: `${topClip.pivot.x}px ${topClip.pivot.y}px`,
          cursor: isDisabled ? 'default' : 'pointer',
        }}
        onClick={handleToggleClick}
        onKeyDown={handleToggleKeyDown}
      >
        <rect x={topClip.x} y={topClip.y} width={topClip.w} height={topClip.h} fill="transparent" />
        <rect
          x={topClip.pivot.x - 8}
          y={topClip.pivot.y - 9}
          width={16}
          height={8}
          rx={1.5}
          fill={fill}
          stroke="#0b1020"
          strokeWidth="1.3"
        />
      </g>

      {/* Bottom latch */}
      <g
        className="pcb-clip"
        data-clip="bottom"
        data-angle={bottomAngle}
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-label={bottomAriaLabel}
        aria-disabled={isDisabled}
        style={{
          transform: `rotate(${bottomAngle}deg)`,
          transformBox: 'view-box',
          transformOrigin: `${bottomClip.pivot.x}px ${bottomClip.pivot.y}px`,
          cursor: isDisabled ? 'default' : 'pointer',
        }}
        onClick={handleToggleClick}
        onKeyDown={handleToggleKeyDown}
      >
        <rect
          x={bottomClip.x}
          y={bottomClip.y}
          width={bottomClip.w}
          height={bottomClip.h}
          fill="transparent"
        />
        <rect
          x={bottomClip.pivot.x - 8}
          y={bottomClip.pivot.y + 1}
          width={16}
          height={8}
          rx={1.5}
          fill={fill}
          stroke="#0b1020"
          strokeWidth="1.3"
        />
      </g>
    </g>
  );
}
