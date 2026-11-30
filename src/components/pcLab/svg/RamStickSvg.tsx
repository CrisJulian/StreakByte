import { useState } from 'react';
import type { RamSlotId, RamSlotState } from '../../../types/streakbyte';

export const RAM_EDGE_STRIP_IMAGE_HREF = '/art/pc-lab/ram-seated-edge-strip.webp';
export const RAM_DDR5_FACE_IMAGE_HREF = '/art/pc-lab/ram-ddr5-face.webp';
export const RAM_DDR4_FACE_IMAGE_HREF = '/art/pc-lab/ram-ddr4-face.webp';
const RAM_STRIP_ASPECT = 456 / 32;

interface RamStickSvgProps {
  id?: string;
  slotId: RamSlotId;
  x: number;
  y: number;
  w: number;
  h: number;
  slotState: RamSlotState;
}

export function RamStickSvg({
  id,
  slotId,
  x,
  y,
  w,
  h,
  slotState,
}: RamStickSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (slotState !== 'placed_unseated' && slotState !== 'seated') {
    return null;
  }

  const isSeated = slotState === 'seated';
  const stripLen = Number((RAM_STRIP_ASPECT * w).toFixed(2));
  const endCapLen = Math.min(13, Math.floor(h * 0.1));
  const topClipId = `ram-strip-top-${slotId.toLowerCase()}`;
  const botClipId = `ram-strip-bot-${slotId.toLowerCase()}`;
  const centerBodyX = x + (4 / 32) * w;
  const centerBodyW = (24 / 32) * w;

  return (
    <g
      id={id ?? `ram-stick-${slotId.toLowerCase()}`}
      data-ram-state={slotState}
      transform={isSeated ? undefined : 'translate(0, -4)'}
      pointerEvents="none"
    >
      {!imgFailed ? (
        <>
          <defs>
            <clipPath id={topClipId}>
              <rect x={x} y={y} width={w} height={endCapLen} />
            </clipPath>
            <clipPath id={botClipId}>
              <rect x={x} y={y + h - endCapLen} width={w} height={endCapLen} />
            </clipPath>
          </defs>
          {/* Plain code-drawn metallic heatspreader bar bridges the two real art retention end caps without a seam */}
          <g data-art={`ram-strip-${slotId.toLowerCase()}`}>
            <rect
              x={centerBodyX}
              y={y + endCapLen - 1}
              width={centerBodyW}
              height={h - endCapLen * 2 + 2}
              fill="var(--pc-art-ram-body)"
              stroke="var(--pc-art-ink)"
              strokeWidth={0.5}
            />
            <rect
              x={x + (13.5 / 32) * w}
              y={y + endCapLen - 1}
              width={(2.5 / 32) * w}
              height={h - endCapLen * 2 + 2}
              fill="var(--pc-art-ram-highlight)"
            />
            <rect
              x={x + (16 / 32) * w}
              y={y + endCapLen - 1}
              width={(2 / 32) * w}
              height={h - endCapLen * 2 + 2}
              fill="var(--pc-art-ram-groove)"
            />
            <g clipPath={`url(#${topClipId})`}>
              <image
                href={RAM_EDGE_STRIP_IMAGE_HREF}
                x={0}
                y={0}
                width={stripLen}
                height={w}
                preserveAspectRatio="xMidYMid meet"
                transform={`translate(${x + w} ${y}) rotate(90)`}
                onError={() => setImgFailed(true)}
              />
            </g>
            <g clipPath={`url(#${botClipId})`}>
              <image
                href={RAM_EDGE_STRIP_IMAGE_HREF}
                x={0}
                y={0}
                width={stripLen}
                height={w}
                preserveAspectRatio="xMidYMid meet"
                transform={`translate(${x + w} ${y + h}) scale(1 -1) rotate(90)`}
                onError={() => setImgFailed(true)}
              />
            </g>
          </g>
          {!isSeated ? (
            <>
              <rect
                x={x + 0.5}
                y={y + 0.5}
                width={w - 1}
                height={h - 1}
                rx={2}
                fill="rgba(34, 211, 238, 0.14)"
                stroke="var(--pc-state-active)"
                strokeWidth={1.5}
                strokeDasharray="4 2"
              />
              <rect
                className="pcb-ram-pulse"
                x={x}
                y={y + 1}
                width={w}
                height={h - 2}
                rx={3}
                fill="none"
                stroke="var(--pc-state-active)"
                strokeWidth={2.5}
              />
            </>
          ) : (
            <rect
              x={x + 0.5}
              y={y + 0.5}
              width={w - 1}
              height={h - 1}
              rx={1.5}
              fill="none"
              stroke="var(--pc-state-ok)"
              strokeWidth={1.2}
              opacity={0.85}
            />
          )}
        </>
      ) : (
        <>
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
        </>
      )}
    </g>
  );
}
