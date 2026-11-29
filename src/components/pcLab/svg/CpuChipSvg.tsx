import { useEffect, useState } from 'react';
import type { CpuRotation } from '../../../types/streakbyte';

export const CPU_AM5_IMAGE_HREF = '/art/pc-lab/cpu-am5-fixed.webp';
export const CPU_LGA1700_IMAGE_HREF = '/art/pc-lab/cpu-lga1700.webp';

interface CpuChipSvgProps {
  id?: string;
  x: number;
  y: number;
  size: number;
  socket: string;
  rotation: CpuRotation;
  ghost?: boolean;
  showPin1Marker?: boolean;
}

const AM5_CAP_OFFSETS = [
  { x: 25, y: 8, w: 6, h: 3 },
  { x: 69, y: 8, w: 6, h: 3 },
  { x: 25, y: 89, w: 6, h: 3 },
  { x: 69, y: 89, w: 6, h: 3 },
  { x: 8, y: 25, w: 3, h: 6 },
  { x: 89, y: 25, w: 3, h: 6 },
  { x: 8, y: 69, w: 3, h: 6 },
  { x: 89, y: 69, w: 3, h: 6 },
];

export function CpuChipSvg({
  id,
  x,
  y,
  size,
  socket,
  rotation,
  ghost = false,
  showPin1Marker = false,
}: CpuChipSvgProps) {
  const isAm5 = socket.toUpperCase() === 'AM5';
  const href = isAm5 ? CPU_AM5_IMAGE_HREF : CPU_LGA1700_IMAGE_HREF;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [href]);

  const isCompact = size < 50;
  const outerSw = isCompact ? 3.5 : 2;
  const innerSw = isCompact ? 2.4 : 1.5;

  const substrateFill = isAm5 ? 'var(--pc-cpu-am5-substrate)' : 'var(--pc-cpu-decoy-substrate)';
  const ihsFill = isAm5 ? 'var(--pc-cpu-am5-ihs)' : 'var(--pc-cpu-decoy-ihs)';
  const accentFill = isAm5 ? 'var(--pc-cpu-am5-accent)' : 'var(--pc-cpu-decoy-accent)';

  return (
    <g
      id={id ?? `cpu-chip-${socket.toLowerCase()}`}
      className="pcb-cpu-rot"
      opacity={ghost ? 0.58 : 1}
      pointerEvents="none"
      style={{
        transform: `rotate(${rotation}deg)`,
        transformBox: 'fill-box',
        transformOrigin: 'center',
      }}
    >
      {!imgFailed ? (
        <>
          <image
            data-art={isAm5 ? 'cpu-am5' : 'cpu-lga1700'}
            href={href}
            x={x}
            y={y}
            width={size}
            height={size}
            preserveAspectRatio="xMidYMid meet"
            onError={() => setImgFailed(true)}
          />
          {showPin1Marker && (() => {
            const renderedW = isAm5 ? size : size * (384 / 456);
            const chipLeft = x + (size - renderedW) / 2;
            const m = Number((size * 0.28).toFixed(2));
            const lx = Number((chipLeft + 0.5).toFixed(2));
            const by = Number((y + size - 0.5).toFixed(2));
            return (
              <polygon
                data-pin1-marker="true"
                points={`${lx},${by} ${Number((lx + m).toFixed(2))},${by} ${lx},${Number((by - m).toFixed(2))}`}
                fill="var(--pc-key-mark)"
                stroke="var(--pc-ink)"
                strokeWidth={1.3}
                strokeLinejoin="round"
              />
            );
          })()}
        </>
      ) : (
        <g transform={`translate(${x} ${y}) scale(${size / 100})`}>
        {/* Outer PCB substrate fitting exact 100x100 footprint */}
        <rect
          x={1}
          y={1}
          width={98}
          height={98}
          rx={4}
          fill={substrateFill}
          stroke="var(--pc-ink)"
          strokeWidth={outerSw}
        />
        {/* 2-step substrate edge highlight */}
        <path
          d="M3 4 H96 V8 H7 V96 H3 Z"
          fill={isAm5 ? 'var(--pc-slate-light)' : 'var(--pc-slate-base)'}
        />

        {isAm5 ? (
          <>
            {/* AM5 left & right keying notches */}
            <rect x={1} y={44} width={4} height={12} fill="var(--pc-ink)" />
            <rect x={95} y={44} width={4} height={12} fill="var(--pc-ink)" />

            {/* Iconic 8-lobed scalloped AM5 heat spreader silhouette (legible at 30x30 & 100x100) */}
            <path
              d="M22 12 H40 V19 H60 V12 H78 L88 22 V40 H81 V60 H88 V78 L78 88 H60 V81 H40 V88 H22 L12 78 V60 H19 V40 H12 V22 Z"
              fill={ihsFill}
              stroke="var(--pc-ink)"
              strokeWidth={innerSw}
              strokeLinejoin="round"
            />
            {/* 2-step flat highlight & shadow inside IHS */}
            <path
              d="M23 14 H38 V21 H62 V14 H76 L85 23 V26 H16 V22 Z"
              fill="var(--pc-metal-bright)"
            />
            <path
              d="M86 64 V77 L77 86 H62 V79 H38 V86 H23 L16 79 V74 H82 Z"
              fill="var(--pc-metal-mid)"
            />
            {/* Center machined crown border */}
            <rect
              x={26}
              y={26}
              width={48}
              height={48}
              rx={3}
              fill="none"
              stroke="var(--pc-metal-mid)"
              strokeWidth={1.3}
            />

            {/* Exposed perimeter SMD capacitors (hidden at tiny 30x30 tray scale) */}
            {!isCompact &&
              AM5_CAP_OFFSETS.map((cap) => (
                <rect
                  key={`cap-${cap.x}-${cap.y}`}
                  x={cap.x}
                  y={cap.y}
                  width={cap.w}
                  height={cap.h}
                  rx={0.5}
                  fill="var(--pc-metal-dark)"
                />
              ))}
          </>
        ) : (
          <>
            {/* LGA1700 top & bottom keying notches (distinct orientation from AM5) */}
            <rect x={44} y={1} width={12} height={4} fill="var(--pc-ink)" />
            <rect x={44} y={95} width={12} height={4} fill="var(--pc-ink)" />

            {/* Elongated rectangular pewter IHS flange */}
            <rect
              x={20}
              y={10}
              width={60}
              height={80}
              rx={4}
              fill={ihsFill}
              stroke="var(--pc-ink)"
              strokeWidth={innerSw}
            />
            {/* Raised inner IHS crown */}
            <rect
              x={27}
              y={17}
              width={46}
              height={66}
              rx={3}
              fill="var(--pc-metal-base)"
              stroke="var(--pc-ink)"
              strokeWidth={innerSw}
            />
            {/* 2-step cel highlight & shadow */}
            <path d="M28 18 H72 V23 H32 V81 H28 Z" fill="var(--pc-metal-bright)" />
            <path d="M70 22 H72 V82 H32 V78 H70 Z" fill="var(--pc-metal-dark)" />
            {!isCompact && (
              <line
                x1={34}
                y1={50}
                x2={66}
                y2={50}
                stroke="var(--pc-metal-mid)"
                strokeWidth="1.2"
              />
            )}
          </>
        )}

        {/* High-contrast pin-1 alignment triangle (bottom-left at 0° rotation) */}
        <polygon
          points="7,93 23,93 7,77"
          fill={accentFill}
          stroke="var(--pc-ink)"
          strokeWidth={innerSw}
        />
        </g>
      )}
    </g>
  );
}
