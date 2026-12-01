import { useState } from 'react';
import type { ClipHotspot } from '../../../data/pcLabData';
import type { RamSlotId, RamSlotState } from '../../../types/streakbyte';

export const DIMM_CLIP_IMAGE_HREF = '/art/pc-lab/dimm-clip.webp';
export const DIMM_CLIP_HINGE_FRAC = { u: 0.1345, v: 0.4695 } as const;
const DIMM_CLIP_ASPECT = 380 / 213;
const DIMM_CLIP_DISPLAY_WIDTH = 16;

export function getRamClipArtLayout(clip: ClipHotspot, side: 'top' | 'bottom') {
  const w = DIMM_CLIP_DISPLAY_WIDTH;
  const h = Number((w / DIMM_CLIP_ASPECT).toFixed(2));
  const x = Number((clip.pivot.x - DIMM_CLIP_HINGE_FRAC.u * w).toFixed(2));
  const y = side === 'top' ? Number((clip.pivot.y - h).toFixed(2)) : clip.pivot.y;
  return { x, y, w, h };
}

interface RamSlotClipsSvgProps {
  id?: string;
  slotId: RamSlotId;
  topClip: ClipHotspot;
  bottomClip: ClipHotspot;
  slotState: RamSlotState;
  disabled?: boolean;
  onToggle: () => void;
  onRemove?: () => void;
}

export function RamSlotClipsSvg({
  id,
  slotId,
  topClip,
  bottomClip,
  slotState,
  disabled = false,
  onToggle,
  onRemove,
}: RamSlotClipsSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const isOpen = slotState === 'clips_open' || slotState === 'placed_unseated';
  const hasStick = slotState === 'placed_unseated' || slotState === 'seated';
  const topAngle = isOpen ? -38 : 0;
  const bottomAngle = isOpen ? 38 : 0;
  const isDisabled = disabled || (hasStick && !onRemove);

  const topAriaLabel =
    slotState === 'clips_closed'
      ? `Open RAM slot ${slotId} clips`
      : slotState === 'clips_open'
        ? `Close RAM slot ${slotId} clips`
        : `Remove RAM from slot ${slotId}`;

  const bottomAriaLabel =
    slotState === 'clips_closed'
      ? `Open RAM slot ${slotId} bottom clip`
      : slotState === 'clips_open'
        ? `Close RAM slot ${slotId} bottom clip`
        : `Remove RAM from slot ${slotId} bottom clip`;

  const fill =
    slotState === 'seated'
      ? '#34d399'
      : isOpen
        ? '#22d3ee'
        : '#cbd5e1';

  const stateTint =
    slotState === 'seated'
      ? 'var(--pc-state-ok)'
      : isOpen
        ? 'var(--pc-state-active)'
        : null;

  const topLayout = getRamClipArtLayout(topClip, 'top');
  const botLayout = getRamClipArtLayout(bottomClip, 'bottom');

  const handleToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isDisabled) {
      if (hasStick) onRemove?.();
      else onToggle();
    }
  };

  const handleToggleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (!isDisabled) {
        if (hasStick) onRemove?.();
        else onToggle();
      }
    }
  };

  return (
    <g
      id={id ?? `ram-clips-${slotId.toLowerCase()}`}
      data-slot-clips={slotId}
      data-state={slotState}
    >
      {/* Top latch artwork (rotates) + fixed non-rotating hitbox sibling */}
      <g
        className="pcb-clip"
        data-clip="top"
        data-angle={topAngle}
        pointerEvents="none"
        style={{
          transform: `rotate(${topAngle}deg)`,
          transformBox: 'view-box',
          transformOrigin: `${topClip.pivot.x}px ${topClip.pivot.y}px`,
        }}
      >
        {!imgFailed ? (
          <>
            <image
              data-art="dimm-clip-top"
              href={DIMM_CLIP_IMAGE_HREF}
              x={topLayout.x}
              y={topLayout.y}
              width={topLayout.w}
              height={topLayout.h}
              preserveAspectRatio="xMidYMid meet"
              onError={() => setImgFailed(true)}
            />
            {stateTint && (
              <rect
                x={topLayout.x - 0.5}
                y={topLayout.y - 0.5}
                width={topLayout.w + 1}
                height={topLayout.h + 1}
                rx={1.5}
                fill="none"
                stroke={stateTint}
                strokeWidth="1.2"
                opacity={0.9}
              />
            )}
          </>
        ) : (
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
        )}
      </g>
      <rect
        data-hitbox={`ram-clip-top-${slotId}`}
        x={topClip.x}
        y={topClip.y}
        width={topClip.w}
        height={topClip.h}
        fill="transparent"
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-label={topAriaLabel}
        aria-disabled={isDisabled}
        style={{ cursor: isDisabled ? 'default' : 'pointer' }}
        onClick={handleToggleClick}
        onKeyDown={handleToggleKeyDown}
      />

      {/* Bottom latch artwork (same file flipped vertically, rotates) + fixed non-rotating hitbox sibling */}
      <g
        className="pcb-clip"
        data-clip="bottom"
        data-angle={bottomAngle}
        pointerEvents="none"
        style={{
          transform: `rotate(${bottomAngle}deg)`,
          transformBox: 'view-box',
          transformOrigin: `${bottomClip.pivot.x}px ${bottomClip.pivot.y}px`,
        }}
      >
        {!imgFailed ? (
          <>
            <g transform={`translate(0 ${Number((2 * (botLayout.y + botLayout.h / 2)).toFixed(2))}) scale(1 -1)`}>
              <image
                data-art="dimm-clip-bottom"
                href={DIMM_CLIP_IMAGE_HREF}
                x={botLayout.x}
                y={botLayout.y}
                width={botLayout.w}
                height={botLayout.h}
                preserveAspectRatio="xMidYMid meet"
                onError={() => setImgFailed(true)}
              />
            </g>
            {stateTint && (
              <rect
                x={botLayout.x - 0.5}
                y={botLayout.y - 0.5}
                width={botLayout.w + 1}
                height={botLayout.h + 1}
                rx={1.5}
                fill="none"
                stroke={stateTint}
                strokeWidth="1.2"
                opacity={0.9}
              />
            )}
          </>
        ) : (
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
        )}
      </g>
      <rect
        data-hitbox={`ram-clip-bottom-${slotId}`}
        x={bottomClip.x}
        y={bottomClip.y}
        width={bottomClip.w}
        height={bottomClip.h}
        fill="transparent"
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-label={bottomAriaLabel}
        aria-disabled={isDisabled}
        style={{ cursor: isDisabled ? 'default' : 'pointer' }}
        onClick={handleToggleClick}
        onKeyDown={handleToggleKeyDown}
      />
    </g>
  );
}
