import { getComponentById, type MotherboardSlotData } from '../../../data/pcLabData';
import type { GpuSlotState, PcComponentId } from '../../../types/streakbyte';

export function getGpuTrayArtMeta(partId: string): { href: string; tag: string } {
  if (partId === 'gpu_long_x16') {
    return { href: '/art/pc-lab/gpu-long-tray.webp', tag: 'triple fan' };
  }
  if (partId === 'gpu_capture_x1') {
    return { href: '/art/pc-lab/capture-card-tray.webp', tag: 'x1' };
  }
  return { href: '/art/pc-lab/gpu-standard-tray.webp', tag: 'dual fan' };
}

interface GpuCardSvgProps {
  id?: string;
  slot: MotherboardSlotData;
  gpuState: GpuSlotState;
  overrideGpuId?: PcComponentId;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
  onSeat?: () => void;
}

export function GpuCardSvg({
  id = 'gpu-card-installed',
  slot,
  gpuState,
  overrideGpuId,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onSeat,
}: GpuCardSvgProps) {
  if (!overrideGpuId && (gpuState.status === 'latch_closed' || gpuState.status === 'latch_open')) {
    return null;
  }

  const { x, y } = slot.position;
  const { w, h } = slot.size;
  const isUnseated = !overrideGpuId && gpuState.status === 'placed_unseated';
  const compId = overrideGpuId ?? gpuState.installedGpuId ?? 'gpu';
  const comp = getComponentById(compId);

  const fanCount = comp?.fanCount ?? (compId === 'gpu_long_x16' ? 3 : compId === 'gpu_capture_x1' ? 0 : 2);
  const powerHeaders =
    comp?.powerHeaderCount ?? (compId === 'gpu_long_x16' ? 2 : compId === 'gpu_capture_x1' ? 0 : 1);
  const isCaptureCard = (comp?.lanes ?? 16) < 16 || fanCount === 0;
  const isTripleFan = fanCount >= 3 || (comp?.lengthMm ?? 260) >= 320;

  const cardX = x + 2;
  const cardW = isCaptureCard
    ? Math.round(w * 0.56)
    : isTripleFan
      ? Math.round(w * 1.18)
      : w - 6;
  const shroudY = y - 2;
  const shroudH = h + 4;
  const fingerW = isCaptureCard ? Math.round(cardW * 0.24) : Math.max(18, Math.min(cardW - 22, w - 24));
  const bumpGap = 10;
  const headerAreaW = powerHeaders > 0 ? powerHeaders * 14 + 8 : 0;
  const fanTrackW = Math.max(24, cardW - 22 - headerAreaW);
  const bumpW = fanCount > 0 ? (fanTrackW - (fanCount - 1) * bumpGap) / fanCount : 0;

  return (
    <g
      id={id}
      data-gpu-status={gpuState.status}
      data-gpu-model={compId}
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
      {/* Stamped steel PCIe rear expansion bracket at left */}
      <path
        d={`M${x - 5} ${shroudY - 4} h9 v3 h-5 v${shroudH + 4} h4 v3 h-8 Z`}
        fill="var(--pc-art-silver)"
        stroke="var(--pc-art-ink)"
        strokeWidth={1.1}
      />

      {/* Gold PCIe edge finger strip along the bottom slot contact */}
      <rect
        x={cardX + 10}
        y={shroudY + shroudH - 1.5}
        width={fingerW}
        height={3}
        rx={0.5}
        fill="var(--pc-art-brass)"
        stroke="var(--pc-art-ink)"
        strokeWidth={0.6}
      />

      {/* Main rounded top-down cooler shroud */}
      <rect
        x={cardX}
        y={shroudY}
        width={cardW}
        height={shroudH}
        rx={4}
        fill="var(--pc-art-gpu-shroud)"
        stroke={isUnseated ? 'var(--pc-state-active)' : 'var(--pc-art-gunmetal)'}
        strokeWidth={isUnseated ? 2 : 1.2}
        strokeDasharray={isUnseated ? '4 2' : undefined}
      />

      {/* Subtle chamfered top-edge highlight */}
      <rect
        x={cardX + 4}
        y={shroudY + 1.5}
        width={cardW - 8}
        height={2.2}
        rx={1}
        fill="var(--pc-art-silver)"
        opacity={0.28}
      />

      {/* Fan-ring bumps (2 or 3 fans) or x1 heatsink fins */}
      {fanCount > 0 ? (
        Array.from({ length: fanCount }).map((_, idx) => {
          const bx = cardX + 10 + idx * (bumpW + bumpGap);
          const cx = bx + bumpW / 2;
          return (
            <g key={idx}>
              {/* Outer fan-ring housing bump */}
              <rect
                x={bx}
                y={shroudY + 5}
                width={bumpW}
                height={shroudH - 10}
                rx={6}
                fill="var(--pc-art-gpu-fan)"
                stroke="var(--pc-art-gunmetal)"
                strokeWidth={0.9}
              />
              {/* Top-edge turbine contour arc */}
              <rect
                x={bx + 5}
                y={shroudY + 7}
                width={Math.max(8, bumpW - 10)}
                height={2}
                rx={1}
                fill="var(--pc-art-gpu-fin)"
              />
              {/* Center hub ridge */}
              <rect
                x={cx - 6}
                y={shroudY + shroudH / 2 - 2}
                width={12}
                height={4}
                rx={2}
                fill="var(--pc-art-case-mid)"
                stroke="var(--pc-art-case-rim)"
                strokeWidth={0.6}
              />
            </g>
          );
        })
      ) : (
        Array.from({ length: 8 }).map((_, idx) => (
          <rect
            key={idx}
            x={cardX + 12 + idx * Math.max(8, Math.floor((cardW - 24) / 8))}
            y={shroudY + 5}
            width={4}
            height={shroudH - 10}
            rx={0.5}
            fill="var(--pc-art-gpu-fin)"
          />
        ))
      )}

      {/* 8-pin auxiliary PCIe power headers on top edge (1 or 2 by part data) */}
      {Array.from({ length: powerHeaders }).map((_, idx) => {
        const hx = cardX + cardW - 10 - (powerHeaders - idx) * 14 + idx * 2;
        return (
          <g key={`pwr-${idx}`}>
            <rect
              x={hx}
              y={shroudY + 2}
              width={11}
              height={5.5}
              rx={1}
              fill="var(--pc-art-ink)"
              stroke="var(--pc-art-case-rim)"
              strokeWidth={0.7}
            />
            <line
              x1={hx + 2}
              y1={shroudY + 4.7}
              x2={hx + 9}
              y2={shroudY + 4.7}
              stroke="var(--pc-art-brass)"
              strokeWidth={1}
              strokeDasharray="1.5 1"
            />
          </g>
        );
      })}

      {/* State cues (code-drawn cyan unseated pulse or seated emerald edge) */}
      {isUnseated ? (
        <rect
          className="pcb-ram-pulse"
          x={cardX - 2}
          y={shroudY - 2}
          width={cardW + 4}
          height={shroudH + 4}
          rx={5}
          fill="none"
          stroke="var(--pc-state-active)"
          strokeWidth={2.5}
        />
      ) : (
        !overrideGpuId && (
          <rect
            x={cardX - 0.5}
            y={shroudY - 0.5}
            width={cardW + 1}
            height={shroudH + 1}
            rx={4.5}
            fill="none"
            stroke="var(--pc-state-ok)"
            strokeWidth={1.2}
            opacity={0.8}
          />
        )
      )}
    </g>
  );
}
