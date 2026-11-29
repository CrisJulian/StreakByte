import { useEffect, useState } from 'react';
import type { CaseSpec } from '../../../data/pcLabData';
import type { CasePsuStatus } from '../../../types/streakbyte';

export const PSU_650W_IMAGE_HREF = '/art/pc-lab/psu-650w.webp';
export const PSU_300W_IMAGE_HREF = '/art/pc-lab/psu-300w.webp';

interface CasePsuSvgProps {
  psuBay: CaseSpec['psuBay'];
  psuStatus: CasePsuStatus;
  installedPsuId?: string | null;
  hasWattageError: boolean;
}

export function CasePsuSvg({ psuBay, psuStatus, installedPsuId, hasWattageError }: CasePsuSvgProps) {
  const is300w = installedPsuId === 'psu_300w';
  const href = is300w ? PSU_300W_IMAGE_HREF : PSU_650W_IMAGE_HREF;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [href]);

  if (psuStatus === 'not_placed') {
    return (
      <g id="case-psu-empty" pointerEvents="none">
        <rect
          x={psuBay.x}
          y={psuBay.y}
          width={psuBay.w}
          height={psuBay.h}
          fill="#020617"
          stroke="#475569"
          strokeWidth={1.4}
          strokeDasharray="4 3"
        />
      </g>
    );
  }

  return (
    <g
      id="case-psu-installed"
      data-psu-status={psuStatus}
      data-psu-model={installedPsuId ?? 'psu'}
      pointerEvents="none"
    >
      {!imgFailed ? (
        <>
          <image
            data-art="case-psu"
            href={href}
            x={psuBay.x + 2}
            y={psuBay.y + 2}
            width={psuBay.w - 4}
            height={psuBay.h - 4}
            preserveAspectRatio="xMidYMid meet"
            onError={() => setImgFailed(true)}
          />
          <rect
            x={psuBay.x}
            y={psuBay.y}
            width={psuBay.w}
            height={psuBay.h}
            rx={3}
            fill="none"
            stroke={hasWattageError ? 'var(--pc-state-error)' : psuStatus === 'psu_secured' ? 'var(--pc-state-ok)' : 'var(--pc-state-active)'}
            strokeWidth={2}
          />
        </>
      ) : (
        <>
          <rect
            x={psuBay.x}
            y={psuBay.y}
            width={psuBay.w}
            height={psuBay.h}
            rx={3}
            fill="#0f172a"
            stroke={hasWattageError ? '#ef4444' : psuStatus === 'psu_secured' ? '#34d399' : '#22d3ee'}
            strokeWidth={2}
          />
          <rect x={psuBay.x + 12} y={psuBay.y + 10} width={psuBay.w - 48} height={psuBay.h - 20} fill="#1e293b" />
        </>
      )}
    </g>
  );
}
