interface CpuSocketPlateClosedSvgProps {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  locked: boolean;
}

export function CpuSocketPlateClosedSvg({
  id = 'cpu-socket-plate-closed',
  x,
  y,
  w,
  h,
  locked,
}: CpuSocketPlateClosedSvgProps) {
  if (locked) {
    // Clamped ILM bracket holding the seated CPU in place while leaving IHS visible
    return (
      <g id={id} data-variant="closed-locked" pointerEvents="none">
        <rect
          x={x + 4}
          y={y + 4}
          width={w - 8}
          height={h - 8}
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="4"
        />
        <rect
          x={x + 4}
          y={y + 4}
          width={w - 8}
          height={h - 8}
          fill="none"
          stroke="#0b1020"
          strokeWidth="1.2"
        />
        <rect x={x + 16} y={y + 2} width={28} height={8} fill="#94a3b8" stroke="#0b1020" strokeWidth="1.2" />
        <rect x={x + w - 44} y={y + 2} width={28} height={8} fill="#94a3b8" stroke="#0b1020" strokeWidth="1.2" />
        <rect x={x + 16} y={y + h - 10} width={28} height={8} fill="#94a3b8" stroke="#0b1020" strokeWidth="1.2" />
        <rect x={x + w - 44} y={y + h - 10} width={28} height={8} fill="#94a3b8" stroke="#0b1020" strokeWidth="1.2" />
      </g>
    );
  }

  return (
    <g id={id} data-variant="closed">
      <rect className="sh" x={x} y={y} width={w} height={h} />
      <rect
        x={x + 12}
        y={y + 10}
        width={w - 24}
        height={h - 20}
        fill="#1e293b"
        stroke="#64748b"
        strokeWidth="2"
      />
      <rect
        x={x + 32}
        y={y + 26}
        width={w - 64}
        height={h - 52}
        fill="#0b1020"
        stroke="#475569"
        strokeWidth="1.5"
      />
      <polygon
        points={`${x + 10},${y + h - 10} ${x + 24},${y + h - 10} ${x + 10},${y + h - 24}`}
        fill="#22d3ee"
      />
    </g>
  );
}
