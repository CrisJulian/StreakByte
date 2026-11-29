import { useState } from 'react';
import { SOCKET_LID_IMAGE_HREF } from './CpuSocketPlateClosedSvg';

interface CpuSocketPlateOpenSvgProps {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const PIN_ROWS = [0.2, 0.31, 0.42, 0.58, 0.69, 0.8];
const PIN_COLS = [0.2, 0.31, 0.42, 0.58, 0.69, 0.8];
const TORX_COORDS = [
  { x: 10, y: 10 },
  { x: 140, y: 10 },
  { x: 10, y: 124 },
  { x: 140, y: 124 },
];

export function CpuSocketPlateOpenSvg({
  id = 'cpu-socket-plate-open',
  x,
  y,
  w,
  h,
}: CpuSocketPlateOpenSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    const cx = x + w / 2;
    const hingeY = y;
    // Reflect vertically across top hinge edge y = hingeY so [y, y + h] -> [y - h, y]
    return (
      <g
        id={id}
        data-variant="open"
        data-lid-state="open"
        pointerEvents="none"
        style={{
          transform: 'scaleY(-1)',
          transformBox: 'view-box',
          transformOrigin: `${cx}px ${hingeY}px`,
        }}
      >
        <image
          id="cpu-socket-lid-image"
          href={SOCKET_LID_IMAGE_HREF}
          x={x}
          y={y}
          width={w}
          height={h}
          preserveAspectRatio="xMidYMid meet"
          onError={() => setImgFailed(true)}
        />
      </g>
    );
  }

  const sx = w / 150;
  const sy = h / 134;

  return (
    <g id={id} data-variant="open">
      <rect className="sh" x={x} y={y} width={w} height={h} />
      <g transform={`translate(${x} ${y}) scale(${sx} ${sy})`} pointerEvents="none">
        {/* Hinged stainless ILM frame folded open above the socket */}
        <rect
          x={14}
          y={-15}
          width={122}
          height={13}
          rx={2}
          fill="var(--pc-metal-base)"
          stroke="var(--pc-ink)"
          strokeWidth="2"
        />
        <rect x={16} y={-13} width={118} height={3} fill="var(--pc-metal-bright)" />
        <rect x={16} y={-6} width={118} height={3} fill="var(--pc-metal-mid)" />
        {/* Twin hinge knuckles bridging to socket carrier */}
        <rect x={44} y={-4} width={16} height={8} rx={1} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.2" />
        <rect x={90} y={-4} width={16} height={8} rx={1} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.2" />

        {/* Outer socket housing */}
        <rect
          x={2}
          y={2}
          width={146}
          height={130}
          rx={4}
          fill="var(--pc-slate-dark)"
          stroke="var(--pc-ink)"
          strokeWidth="2"
        />
        <rect
          x={12}
          y={8}
          width={126}
          height={118}
          rx={3}
          fill="var(--pc-slate-base)"
          stroke="var(--pc-ink)"
          strokeWidth="1.4"
        />

        {/* Recessed AM5 LGA-1718 pin grid well */}
        <rect
          x={18}
          y={13}
          width={114}
          height={108}
          rx={3}
          fill="var(--pc-cavity)"
          stroke="var(--pc-ink)"
          strokeWidth="1.5"
        />

        {/* Neutral silver-gray LGA contact pads */}
        <g fill="var(--pc-metal-dark)">
          {PIN_ROWS.flatMap((ry) =>
            PIN_COLS.map((rx) => (
              <rect
                key={`${rx}-${ry}`}
                x={Math.round(18 + 114 * rx) - 2}
                y={Math.round(13 + 108 * ry) - 2}
                width={4}
                height={4}
                rx={0.5}
              />
            )),
          )}
        </g>

        {/* Central SMD capacitor island */}
        <rect
          x={58}
          y={51}
          width={34}
          height={32}
          rx={2}
          fill="var(--pc-slate-dark)"
          stroke="var(--pc-slate-light)"
          strokeWidth="1.2"
        />
        <rect x={63} y={57} width={8} height={4} fill="var(--pc-metal-mid)" />
        <rect x={79} y={57} width={8} height={4} fill="var(--pc-metal-mid)" />
        <rect x={63} y={73} width={8} height={4} fill="var(--pc-metal-mid)" />
        <rect x={79} y={73} width={8} height={4} fill="var(--pc-metal-mid)" />

        {/* Left & right AM5 physical keying notches */}
        <rect x={16} y={59} width={5} height={16} rx={1} fill="var(--pc-metal-base)" stroke="var(--pc-ink)" strokeWidth="1.2" />
        <rect x={129} y={59} width={5} height={16} rx={1} fill="var(--pc-metal-base)" stroke="var(--pc-ink)" strokeWidth="1.2" />

        {/* Corner Torx retention bosses */}
        {TORX_COORDS.map((pt) => (
          <g key={`open-torx-${pt.x}-${pt.y}`}>
            <circle cx={pt.x} cy={pt.y} r={4.5} fill="var(--pc-metal-dark)" stroke="var(--pc-ink)" strokeWidth="1.2" />
            <circle cx={pt.x} cy={pt.y} r={1.8} fill="var(--pc-ink)" />
          </g>
        ))}

        {/* Neutral pin-1 alignment triangle (bottom-left) */}
        <polygon
          points="10,124 24,124 10,110"
          fill="var(--pc-key-mark)"
          stroke="var(--pc-ink)"
          strokeWidth="1.2"
        />
      </g>
    </g>
  );
}
