interface CpuSocketPlateOpenSvgProps {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const PIN_ROWS = [0.18, 0.31, 0.44, 0.57, 0.7, 0.83];
const PIN_COLS = [0.17, 0.3, 0.43, 0.57, 0.7, 0.83];

export function CpuSocketPlateOpenSvg({
  id = 'cpu-socket-plate-open',
  x,
  y,
  w,
  h,
}: CpuSocketPlateOpenSvgProps) {
  return (
    <g id={id} data-variant="open">
      {/* Open retention frame hinged upward above the socket */}
      <rect
        x={x + 12}
        y={y - 16}
        width={w - 24}
        height={14}
        fill="#64748b"
        stroke="#0b1020"
        strokeWidth="1.5"
        opacity="0.85"
      />
      <rect className="sh" x={x} y={y} width={w} height={h} />
      <g fill="#22d3ee" stroke="none" opacity="0.45">
        {PIN_ROWS.flatMap((ry) =>
          PIN_COLS.map((rx) => (
            <circle
              key={`${rx}-${ry}`}
              cx={Math.round(x + w * rx)}
              cy={Math.round(y + h * ry)}
              r={2}
            />
          )),
        )}
      </g>
      {/* Socket corner alignment triangle (bottom-left) */}
      <polygon
        points={`${x + 10},${y + h - 10} ${x + 24},${y + h - 10} ${x + 10},${y + h - 24}`}
        fill="#22d3ee"
        stroke="#0b1020"
        strokeWidth="1"
      />
    </g>
  );
}
