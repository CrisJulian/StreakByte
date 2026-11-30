import { useState } from 'react';
import type { CaseSpec } from '../../../data/pcLabData';

export const IO_SHIELD_IMAGE_HREF = '/art/pc-lab/io-shield.webp';

interface IoShieldSvgProps {
  ioCutout: CaseSpec['ioCutout'];
  installed: boolean;
  skippedWarning: boolean;
}

export function IoShieldSvg({ ioCutout, installed, skippedWarning }: IoShieldSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!installed) {
    return (
      <g id="case-io-cutout-empty" pointerEvents="none">
        <rect
          x={ioCutout.x}
          y={ioCutout.y}
          width={ioCutout.w}
          height={ioCutout.h}
          fill={skippedWarning ? 'rgba(245, 158, 11, 0.16)' : '#020617'}
          stroke={skippedWarning ? '#f59e0b' : '#475569'}
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      </g>
    );
  }

  return (
    <g id="case-io-shield-installed" pointerEvents="none">
      {!imgFailed ? (
        <>
          <rect
            x={ioCutout.x}
            y={ioCutout.y}
            width={ioCutout.w}
            height={ioCutout.h}
            rx={1.5}
            fill="var(--pc-art-case-mid)"
            stroke="var(--pc-state-ok)"
            strokeWidth={1.3}
          />
          <image
            data-art="case-io-shield"
            href={IO_SHIELD_IMAGE_HREF}
            x={ioCutout.x}
            y={ioCutout.y + 2}
            width={ioCutout.w}
            height={ioCutout.h - 4}
            preserveAspectRatio="xMidYMid meet"
            onError={() => setImgFailed(true)}
          />
        </>
      ) : (
        <>
          <rect
            x={ioCutout.x}
            y={ioCutout.y}
            width={ioCutout.w}
            height={ioCutout.h}
            fill="#94a3b8"
            stroke="#0b1020"
            strokeWidth={1.5}
          />
          <rect x={ioCutout.x + 4} y={ioCutout.y + 14} width={ioCutout.w - 8} height={14} fill="#1e293b" />
          <rect x={ioCutout.x + 4} y={ioCutout.y + 38} width={ioCutout.w - 8} height={20} fill="#1e293b" />
          <rect x={ioCutout.x + 4} y={ioCutout.y + 68} width={ioCutout.w - 8} height={24} fill="#1e293b" />
        </>
      )}
    </g>
  );
}
