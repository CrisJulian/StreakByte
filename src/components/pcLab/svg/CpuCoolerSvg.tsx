interface CpuCoolerSvgProps {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function CpuCoolerSvg({
  id = 'cpu-cooler-installed',
  x,
  y,
  w,
  h,
}: CpuCoolerSvgProps) {
  const cx = x + w / 2;
  const cy = y + h / 2;

  return (
    <g id={id}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="#f3f3f3"
        stroke="#0c0c0c"
        strokeWidth="1.5"
      />
      <g transform={`translate(${cx} ${cy})`}>
        <circle r="48" fill="#ffffff" stroke="var(--dark-card)" strokeWidth="1.5" />
        <g fill="var(--cyan)" stroke="var(--dark-card)" strokeWidth="1.2">
          <path d="M0 0C-8-24 8-40 22-34 22-14 12-4 0 0z" />
          <path d="M0 0C24-8 40 8 34 22 14 22 4 12 0 0z" />
          <path d="M0 0C8 24-8 40-22 34-22 14-12 4 0 0z" />
          <path d="M0 0C-24 8-40-8-34-22-14-22-4-12 0 0z" />
        </g>
        <circle r="10" fill="var(--dark-card)" />
      </g>
    </g>
  );
}
