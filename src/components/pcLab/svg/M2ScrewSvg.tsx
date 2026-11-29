import { useState } from 'react';
import type { StandoffHotspot } from '../../../data/pcLabData';
import type { M2SlotState } from '../../../types/streakbyte';

export const STANDOFF_IMAGE_HREF = '/art/pc-lab/standoff.webp';
export const SCREW_IMAGE_HREF = '/art/pc-lab/screw.webp';
const STANDOFF_W = 13.5;
const STANDOFF_H = Number((STANDOFF_W * (435 / 476)).toFixed(2));
const SCREW_W = 14;
const SCREW_H = Number((SCREW_W * (430 / 428)).toFixed(2));

interface M2ScrewSvgProps {
  id?: string;
  standoff: StandoffHotspot;
  m2State: M2SlotState;
  holdProgress?: number;
  disabled?: boolean;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
  onActivate: () => void;
}

export function M2ScrewSvg({
  id = 'm2-standoff-screw',
  standoff,
  m2State,
  holdProgress = 0,
  disabled = false,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onActivate,
}: M2ScrewSvgProps) {
  const [standoffImgFailed, setStandoffImgFailed] = useState(false);
  const [screwImgFailed, setScrewImgFailed] = useState(false);

  const { cx, cy } = standoff;
  const screwPresent = m2State.screwLocation === 'standoff';
  const canRemove = m2State.status === 'screw_installed' && screwPresent;
  const canFasten = m2State.status === 'ssd_flat' && screwPresent;
  const isSecured = m2State.status === 'secured';
  const interactive = (canRemove || canFasten) && !disabled;

  const ariaLabel = canRemove
    ? 'Remove M.2 screw'
    : canFasten
      ? 'Fasten M.2 screw'
      : 'M.2 screw fastened';

  return (
    <g id="m2-standoff-layer">
      {/* Standoff post */}
      {!standoffImgFailed ? (
        <image
          data-art="m2-standoff"
          href={STANDOFF_IMAGE_HREF}
          x={Number((cx - STANDOFF_W / 2).toFixed(2))}
          y={Number((cy - STANDOFF_H / 2).toFixed(2))}
          width={STANDOFF_W}
          height={STANDOFF_H}
          preserveAspectRatio="xMidYMid meet"
          pointerEvents="none"
          onError={() => setStandoffImgFailed(true)}
        />
      ) : (
        <>
          <circle
            cx={cx}
            cy={cy}
            r={5}
            fill="var(--pc-art-brass)"
            stroke="var(--pc-art-ink)"
            strokeWidth="1.2"
            pointerEvents="none"
          />
          <circle cx={cx} cy={cy} r={2} fill="var(--pc-art-ink)" pointerEvents="none" />
        </>
      )}

      {screwPresent && (
        <>
          {/* Screw illustration (spinning group is pure art) */}
          <g
            id={id}
            className="pcb-screw"
            data-screw-state={m2State.status}
            pointerEvents="none"
          >
            <g className={holdProgress > 0 ? 'pcb-screw-spin' : undefined}>
              {!screwImgFailed ? (
                <>
                  <image
                    data-art={id}
                    href={SCREW_IMAGE_HREF}
                    x={Number((cx - SCREW_W / 2).toFixed(2))}
                    y={Number((cy - SCREW_H / 2).toFixed(2))}
                    width={SCREW_W}
                    height={SCREW_H}
                    preserveAspectRatio="xMidYMid meet"
                    onError={() => setScrewImgFailed(true)}
                  />
                  {isSecured && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={7.5}
                      fill="none"
                      stroke="var(--pc-state-ok)"
                      strokeWidth={1.3}
                    />
                  )}
                </>
              ) : (
                <>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={7}
                    fill={isSecured ? 'var(--pc-state-ok)' : 'var(--pc-art-silver)'}
                    stroke="var(--pc-art-ink)"
                    strokeWidth="1.5"
                  />
                  <path
                    d={`M${cx - 3.5} ${cy}h7M${cx} ${cy - 3.5}v7`}
                    stroke="var(--pc-art-ink)"
                    strokeWidth="1.4"
                  />
                </>
              )}
            </g>
          </g>

          {/* Non-rotating 44x44 hitbox sibling */}
          <rect
            data-hitbox={id}
            x={standoff.x}
            y={standoff.y}
            width={standoff.w}
            height={standoff.h}
            fill="transparent"
            role="button"
            tabIndex={interactive ? 0 : -1}
            aria-label={ariaLabel}
            aria-disabled={!interactive}
            style={{ cursor: interactive ? 'pointer' : 'default' }}
            onPointerDown={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onPointerDown?.();
            }}
            onPointerUp={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onPointerUp?.();
            }}
            onPointerCancel={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onPointerCancel?.();
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (interactive) {
                onActivate();
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                if (interactive) {
                  onActivate();
                }
              }
            }}
          />
        </>
      )}
    </g>
  );
}
