import { useState } from 'react';
import type { CaseScrewPoint } from '../../../data/pcLabData';
import type { CaseScrewStatus } from '../../../types/streakbyte';
import { SCREW_IMAGE_HREF } from './M2ScrewSvg';

const CASE_SCREW_SIZE = 12;

interface CaseScrewSvgProps {
  screw: CaseScrewPoint;
  group: 'board' | 'psu' | 'gpu_bracket';
  status: CaseScrewStatus;
  readyToPlace: boolean;
  holdProgress: number;
  disabled: boolean;
  onPlace: () => void;
  onFasten: () => void;
  onPointerDown: () => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
}

export function CaseScrewSvg({
  screw,
  group,
  status,
  readyToPlace,
  holdProgress,
  disabled,
  onPlace,
  onFasten,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
}: CaseScrewSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { cx, cy, hit } = screw;

  const groupLabel =
    group === 'board' ? 'motherboard screw' : group === 'psu' ? 'PSU screw' : 'GPU bracket screw';
  const ariaLabel =
    status === 'tray'
      ? `Place ${groupLabel} ${screw.id}`
      : status === 'placed'
        ? `Fasten ${groupLabel} ${screw.id}`
        : `${groupLabel} ${screw.id} fastened`;

  const isInteractive = !disabled && (status === 'placed' || (status === 'tray' && readyToPlace));
  const spinDeg = status === 'fastened' ? 180 : holdProgress > 0 ? Math.round(holdProgress * 360) : 0;

  return (
    <g id={`case-screw-layer-${screw.id}`}>
      {/* Rotating screw illustration */}
      <g
        id={`case-screw-${screw.id}`}
        className="pcb-screw"
        data-screw-group={group}
        data-screw-status={status}
        pointerEvents="none"
        style={{
          transform: `rotate(${spinDeg}deg)`,
          transformBox: 'view-box',
          transformOrigin: `${cx}px ${cy}px`,
        }}
      >
        {status !== 'tray' && (
          !imgFailed ? (
            <>
              <image
                data-art={`case-screw-${screw.id}`}
                href={SCREW_IMAGE_HREF}
                x={cx - CASE_SCREW_SIZE / 2}
                y={cy - CASE_SCREW_SIZE / 2}
                width={CASE_SCREW_SIZE}
                height={CASE_SCREW_SIZE}
                preserveAspectRatio="xMidYMid meet"
                onError={() => setImgFailed(true)}
              />
              {status === 'fastened' && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={CASE_SCREW_SIZE / 2 + 0.5}
                  fill="none"
                  stroke="var(--pc-state-ok)"
                  strokeWidth={1.2}
                />
              )}
            </>
          ) : (
            <>
              <circle
                cx={cx}
                cy={cy}
                r={status === 'placed' ? 6 : 5}
                fill={status === 'fastened' ? '#34d399' : '#cbd5e1'}
                stroke="#0b1020"
                strokeWidth={1.4}
              />
              <path
                d={`M${cx - 3} ${cy}h6M${cx} ${cy - 3}v6`}
                stroke="#0b1020"
                strokeWidth={1.2}
              />
            </>
          )
        )}
      </g>

      {/* Fixed non-rotating 44x44 hitbox sibling */}
      <rect
        data-hitbox={`case-screw-${screw.id}`}
        x={hit.x}
        y={hit.y}
        width={hit.w}
        height={hit.h}
        fill="transparent"
        role={isInteractive ? 'button' : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        aria-label={isInteractive ? ariaLabel : undefined}
        aria-disabled={!isInteractive}
        style={{ cursor: isInteractive ? 'pointer' : 'default' }}
        onPointerDown={status === 'placed' && !disabled ? onPointerDown : undefined}
        onPointerUp={status === 'placed' ? onPointerUp : undefined}
        onPointerCancel={status === 'placed' ? onPointerCancel : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (!isInteractive) return;
          if (status === 'tray') onPlace();
          else if (status === 'placed') onFasten();
        }}
        onKeyDown={(e) => {
          if (!isInteractive) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            if (status === 'tray') onPlace();
            else if (status === 'placed') onFasten();
          }
        }}
      />
    </g>
  );
}
