import { useState } from 'react';
import type { LatchHotspot } from '../../../data/pcLabData';
import type { GpuSlotState } from '../../../types/streakbyte';

export const PCIE_LATCH_IMAGE_HREF = '/art/pc-lab/pcie-latch.webp';
const LATCH_W = 32;
const LATCH_H = Number((LATCH_W * (104 / 456)).toFixed(2));
const LATCH_PIVOT_U = 0.0858;
const LATCH_PIVOT_V = 0.6295;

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
  const [imgFailed, setImgFailed] = useState(false);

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

  const isSeated = gpuState.status === 'seated' || gpuState.status === 'bracket_secured';
  const fill = isSeated
    ? 'var(--pc-state-ok)'
    : isOpen
      ? 'var(--pc-state-active)'
      : 'var(--pc-art-silver)';

  const imgX = Number((latch.pivot.x - LATCH_W * LATCH_PIVOT_U).toFixed(2));
  const imgY = Number((latch.pivot.y - LATCH_H * LATCH_PIVOT_V).toFixed(2));

  return (
    <g id={`${id}-layer`}>
      {/* Rotating latch illustration */}
      <g
        id={id}
        className="pcb-clip"
        data-latch-state={gpuState.status}
        data-angle={angle}
        pointerEvents="none"
        style={{
          transform: `rotate(${angle}deg)`,
          transformBox: 'view-box',
          transformOrigin: `${latch.pivot.x}px ${latch.pivot.y}px`,
        }}
      >
        {!imgFailed ? (
          <>
            <image
              href={PCIE_LATCH_IMAGE_HREF}
              x={imgX}
              y={imgY}
              width={LATCH_W}
              height={LATCH_H}
              preserveAspectRatio="xMidYMid meet"
              onError={() => setImgFailed(true)}
            />
            {(isOpen || isSeated) && (
              <rect
                x={imgX - 0.8}
                y={imgY - 0.8}
                width={LATCH_W + 1.6}
                height={LATCH_H + 1.6}
                rx={1.5}
                fill="none"
                stroke={isSeated ? 'var(--pc-state-ok)' : 'var(--pc-state-active)'}
                strokeWidth={1.1}
                opacity={0.9}
              />
            )}
          </>
        ) : (
          <>
            <rect
              x={latch.pivot.x - 2}
              y={latch.pivot.y - 6}
              width={16}
              height={12}
              rx={2}
              fill={fill}
              stroke="var(--pc-art-ink)"
              strokeWidth="1.4"
            />
            <circle cx={latch.pivot.x} cy={latch.pivot.y} r={2.5} fill="var(--pc-art-ink)" />
          </>
        )}
      </g>

      {/* Fixed non-rotating 44x44 hitbox sibling */}
      <rect
        data-hitbox={id}
        x={latch.x}
        y={latch.y}
        width={latch.w}
        height={latch.h}
        fill="transparent"
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-label={ariaLabel}
        aria-disabled={isDisabled}
        style={{ cursor: isDisabled ? 'default' : 'pointer' }}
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
      />
    </g>
  );
}
