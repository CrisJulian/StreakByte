import { useEffect, useState } from 'react';

export const COOLER_STANDARD_IMAGE_HREF = '/art/pc-lab/cooler-standard.webp';
export const COOLER_TALL_IMAGE_HREF = '/art/pc-lab/cooler-tall.webp';

interface CpuCoolerSvgProps {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  coolerId?: string | null;
}

export function CpuCoolerSvg({
  id = 'cpu-cooler-installed',
  x,
  y,
  w,
  h,
  coolerId,
}: CpuCoolerSvgProps) {
  const isTall = coolerId === 'cooler_tall_am5';
  const href = isTall ? COOLER_TALL_IMAGE_HREF : COOLER_STANDARD_IMAGE_HREF;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [href]);

  // Standard 1:1 fan fits cleanly centered inside COOLER box (132.88x132.88 in 151x175);
  // Tall dual-tower decoy spans full box width (151x152) so size difference is visibly clear on-board.
  const fitW = isTall ? w : Number((Math.min(w, h) * 0.88).toFixed(2));
  const fitH = isTall ? Number((fitW * (460 / 457)).toFixed(2)) : fitW;
  const fitX = Number((x + (w - fitW) / 2).toFixed(2));
  const fitY = Number((y + (h - fitH) / 2).toFixed(2));

  const cx = x + w / 2;
  const cy = y + h / 2;

  return (
    <g id={id} data-cooler-model={coolerId ?? 'cooler'}>
      {!imgFailed ? (
        <image
          data-art={id}
          href={href}
          x={fitX}
          y={fitY}
          width={fitW}
          height={fitH}
          preserveAspectRatio="xMidYMid meet"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill="var(--pc-cooler-frame-fill)"
            stroke="var(--pc-cooler-frame-stroke)"
            strokeWidth="1.5"
          />
          <g transform={`translate(${cx} ${cy})`}>
            <circle
              r="48"
              fill="var(--pc-cooler-shroud-fill)"
              stroke="var(--pc-cooler-frame-stroke)"
              strokeWidth="1.5"
            />
            <g
              fill="var(--pc-cooler-blade-fill)"
              stroke="var(--pc-cooler-frame-stroke)"
              strokeWidth="1.2"
            >
              <path d="M0 0C-8-24 8-40 22-34 22-14 12-4 0 0z" />
              <path d="M0 0C24-8 40 8 34 22 14 22 4 12 0 0z" />
              <path d="M0 0C8 24-8 40-22 34-22 14-12 4 0 0z" />
              <path d="M0 0C-24 8-40-8-34-22-14-22-4-12 0 0z" />
            </g>
            <circle r="10" fill="var(--pc-cooler-hub-fill)" />
          </g>
        </>
      )}
    </g>
  );
}
