import type { LeverHotspot } from '../../../data/pcLabData';
import type { CpuSocketState } from '../../../types/streakbyte';

export const LEVER_IMAGE_HREF = '/art/pc-lab/socket-lever.webp';
// Trim fraction (u, v) of the bend-corner pivot in art-intake/processed/socket-lever.png (451x70)
export const LEVER_ORIG_PIVOT_FRAC = { u: 0.9789, v: 0.1429 } as const;
// After 90deg CCW rotation + horizontal mirror (70x451): hinge pin points LEFT into socket, shaft hangs down
export const LEVER_ROTATED_PIVOT_FRAC = {
  u: 1 - LEVER_ORIG_PIVOT_FRAC.v,
  v: 1 - LEVER_ORIG_PIVOT_FRAC.u,
} as const;
const LEVER_ROTATED_ASPECT = 70 / 451;
const LEVER_DISPLAY_HEIGHT = 117;

export function getLeverArtLayout(hotspot: LeverHotspot) {
  const imgH = LEVER_DISPLAY_HEIGHT;
  const imgW = Number((imgH * LEVER_ROTATED_ASPECT).toFixed(2));
  const imgX = Number((hotspot.pivot.x - LEVER_ROTATED_PIVOT_FRAC.u * imgW).toFixed(2));
  const imgY = Number((hotspot.pivot.y - LEVER_ROTATED_PIVOT_FRAC.v * imgH).toFixed(2));
  const originX = Number((imgX + LEVER_ROTATED_PIVOT_FRAC.u * imgW).toFixed(2));
  const originY = Number((imgY + LEVER_ROTATED_PIVOT_FRAC.v * imgH).toFixed(2));
  return { imgX, imgY, imgW, imgH, originX, originY };
}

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
  const openAngle = hotspot.openAngleDeg ?? 180;
  const angle = isUp ? openAngle : 0;
  const activeHitbox = isUp
    ? (hotspot.openHitbox ?? hotspot)
    : (hotspot.closedHitbox ?? hotspot);

  const ariaLabel =
    socketState === 'lever_down'
      ? 'Lift CPU socket lever'
      : socketState === 'lever_up'
        ? 'Lower CPU socket lever'
        : socketState === 'cpu_placed'
          ? 'Lock CPU socket lever'
          : 'CPU socket lever locked';

  const { imgX, imgY, imgW, imgH, originX, originY } = getLeverArtLayout(hotspot);
  const stateTint = isLocked ? 'var(--pc-state-ok)' : isUp ? 'var(--pc-state-active)' : null;

  return (
    <g id={`${id}-layer`}>
      {/* Rotating realistic steel retention lever */}
      <g
        id={id}
        className="pcb-lever"
        data-state={socketState}
        data-angle={angle}
        pointerEvents="none"
        style={{
          transform: `rotate(${angle}deg)`,
          transformBox: 'view-box',
          transformOrigin: `${originX}px ${originY}px`,
        }}
      >
        <g data-art="cpu-socket-lever">
          <image
            id="cpu-socket-lever-image"
            href={LEVER_IMAGE_HREF}
            x={imgX}
            y={imgY}
            width={imgW}
            height={imgH}
            preserveAspectRatio="none"
          />
        </g>

        {/* Code-drawn state tint ring (separate from neutral hardware art) */}
        {stateTint && (
          <g data-state-tint={socketState}>
            <rect
              x={imgX - 2}
              y={imgY - 2}
              width={imgW + 4}
              height={imgH + 4}
              rx={4}
              fill="none"
              stroke={stateTint}
              strokeWidth="1.5"
              opacity={0.9}
            />
          </g>
        )}
      </g>

      {/* Non-rotating JSON hitbox sibling */}
      <rect
        data-hitbox={id}
        x={activeHitbox.x}
        y={activeHitbox.y}
        width={activeHitbox.w}
        height={activeHitbox.h}
        fill="transparent"
        role="button"
        tabIndex={disabled || isLocked ? -1 : 0}
        aria-label={ariaLabel}
        aria-disabled={disabled || isLocked}
        style={{ cursor: disabled || isLocked ? 'default' : 'pointer' }}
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
      />
    </g>
  );
}
