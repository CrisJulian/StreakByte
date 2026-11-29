import { useEffect, useState } from 'react';
import type { CaseSpec } from '../../../data/pcLabData';

export const CASE_ATX_IMAGE_HREF = '/art/pc-lab/case-atx.webp';
export const CASE_COMPACT_IMAGE_HREF = '/art/pc-lab/case-compact.webp';

interface CaseChassisSvgProps {
  pcCase: CaseSpec;
}

export function CaseChassisSvg({ pcCase }: CaseChassisSvgProps) {
  const { chassisRect, frontPanelRect, psuShroudRect } = pcCase;
  const href = pcCase.id === 'case_itx_compact' ? CASE_COMPACT_IMAGE_HREF : CASE_ATX_IMAGE_HREF;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [href]);

  return (
    <g id="case-chassis">
      {!imgFailed ? (
        <image
          data-art={`case-chassis-${pcCase.id}`}
          href={href}
          x={chassisRect.x}
          y={chassisRect.y}
          width={chassisRect.w}
          height={chassisRect.h}
          preserveAspectRatio="xMidYMid meet"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <>
          <rect
            x={chassisRect.x}
            y={chassisRect.y}
            width={chassisRect.w}
            height={chassisRect.h}
            rx={6}
            fill="var(--pc-art-ink)"
            stroke="var(--pc-art-gunmetal)"
            strokeWidth={2.5}
          />
          <rect
            x={chassisRect.x + 8}
            y={chassisRect.y + 8}
            width={chassisRect.w - 16}
            height={chassisRect.h - 16}
            fill="#111827"
            stroke="#334155"
            strokeWidth={1.2}
          />
          <rect
            x={frontPanelRect.x}
            y={frontPanelRect.y}
            width={frontPanelRect.w}
            height={frontPanelRect.h}
            rx={2}
            fill="#1e293b"
            stroke="#475569"
            strokeWidth={1.2}
          />
          <rect
            x={psuShroudRect.x}
            y={psuShroudRect.y}
            width={psuShroudRect.w}
            height={psuShroudRect.h}
            fill="#1e293b"
            stroke="#334155"
            strokeWidth={1.4}
          />
        </>
      )}
    </g>
  );
}
