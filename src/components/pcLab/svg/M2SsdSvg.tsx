import { useState } from 'react';
import type { MotherboardSlotData } from '../../../data/pcLabData';
import type { M2SlotState } from '../../../types/streakbyte';

export const M2_NVME_IMAGE_HREF = '/art/pc-lab/m2-nvme.webp';
const M2_STICK_H = 52;
const M2_NAT_W = Number((M2_STICK_H * (453 / 133)).toFixed(2));
const M2_STICK_W = 259;

interface M2SsdSvgProps {
  id?: string;
  slot: MotherboardSlotData;
  m2State: M2SlotState;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
  onPressFlat?: () => void;
}

export function M2SsdSvg({
  id = 'm2-ssd-stick',
  slot,
  m2State,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPressFlat,
}: M2SsdSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (m2State.status === 'screw_installed' || m2State.status === 'screw_removed') {
    return null;
  }

  const { x, y } = slot.position;
  const { w, h } = slot.size;
  const pivot = slot.hotspots.connector?.pivot ?? { x: x + w - 24, y: y + h / 2 };
  const angledDeg = slot.angledDeg ?? 28;
  const isAngled = m2State.status === 'ssd_angled';
  const isFlat = m2State.status === 'ssd_flat';
  const isSecured = m2State.status === 'secured';

  const angle = isAngled ? angledDeg : 0;
  const imgX = Number((pivot.x + 2 - M2_STICK_W).toFixed(2));
  const imgY = Number((pivot.y - M2_STICK_H / 2).toFixed(2));
  const rightImgX = Number((imgX + M2_STICK_W - M2_NAT_W).toFixed(2));
  const leftClipId = `${id}-clip-left`;
  const rightClipId = `${id}-clip-right`;

  return (
    <g
      id={id}
      className="pcb-m2-ssd"
      data-m2-status={m2State.status}
      data-angle={angle}
      pointerEvents={isAngled ? 'auto' : 'none'}
      onPointerDown={isAngled ? onPointerDown : undefined}
      onPointerUp={isAngled ? onPointerUp : undefined}
      onPointerCancel={isAngled ? onPointerCancel : undefined}
      onClick={
        isAngled && onPressFlat
          ? (e) => {
              e.stopPropagation();
              onPressFlat();
            }
          : undefined
      }
      style={{
        transform: `rotate(${angle}deg)`,
        transformBox: 'view-box',
        transformOrigin: `${pivot.x}px ${pivot.y}px`,
        cursor: isAngled ? 'pointer' : undefined,
      }}
    >
      {!imgFailed ? (
        <>
          <defs>
            <clipPath id={leftClipId}>
              <rect x={imgX} y={imgY} width={96} height={M2_STICK_H} />
            </clipPath>
            <clipPath id={rightClipId}>
              <rect x={Number((imgX + M2_STICK_W - 97).toFixed(2))} y={imgY} width={97} height={M2_STICK_H} />
            </clipPath>
          </defs>
          <rect
            x={imgX + 94}
            y={imgY + 0.8}
            width={M2_STICK_W - 189}
            height={M2_STICK_H - 1.6}
            fill="var(--pc-art-m2-pcb)"
          />
          <rect
            x={imgX + 94}
            y={Number((imgY + 7.44).toFixed(2))}
            width={M2_STICK_W - 189}
            height={33.23}
            fill="var(--pc-art-m2-label)"
          />
          <image
            data-art={`${id}-left`}
            href={M2_NVME_IMAGE_HREF}
            x={imgX}
            y={imgY}
            width={M2_NAT_W}
            height={M2_STICK_H}
            preserveAspectRatio="xMidYMid meet"
            clipPath={`url(#${leftClipId})`}
            onError={() => setImgFailed(true)}
          />
          <image
            data-art={`${id}-right`}
            href={M2_NVME_IMAGE_HREF}
            x={rightImgX}
            y={imgY}
            width={M2_NAT_W}
            height={M2_STICK_H}
            preserveAspectRatio="xMidYMid meet"
            clipPath={`url(#${rightClipId})`}
            onError={() => setImgFailed(true)}
          />
          <rect
            x={imgX + 1}
            y={imgY + 2}
            width={M2_STICK_W - 2}
            height={M2_STICK_H - 4}
            rx={2}
            fill={isAngled ? 'rgba(34, 211, 238, 0.12)' : 'none'}
            stroke={
              isSecured
                ? 'var(--pc-state-ok)'
                : isFlat
                  ? 'var(--pc-state-warn)'
                  : 'var(--pc-state-active)'
            }
            strokeWidth={isSecured ? 1.3 : 1.8}
            strokeDasharray={isSecured ? undefined : '4 2'}
          />
          {isAngled && (
            <rect
              className="pcb-ram-pulse"
              x={imgX - 1}
              y={imgY}
              width={M2_STICK_W + 2}
              height={M2_STICK_H}
              rx={3}
              fill="none"
              stroke="var(--pc-state-active)"
              strokeWidth={2.5}
            />
          )}
        </>
      ) : (
        <>
          <rect
            x={imgX}
            y={imgY + 2}
            width={M2_STICK_W}
            height={M2_STICK_H - 4}
            rx={2}
            fill={isSecured ? 'var(--pc-art-pcb)' : 'var(--pc-art-case-mid)'}
            stroke={
              isSecured
                ? 'var(--pc-state-ok)'
                : isFlat
                  ? 'var(--pc-state-warn)'
                  : 'var(--pc-state-active)'
            }
            strokeWidth={isSecured ? 1.5 : 2}
            strokeDasharray={isSecured ? undefined : '4 2'}
          />
          {isAngled && (
            <rect
              className="pcb-ram-pulse"
              x={imgX - 2}
              y={imgY}
              width={M2_STICK_W + 4}
              height={M2_STICK_H}
              rx={3}
              fill="none"
              stroke="var(--pc-state-active)"
              strokeWidth={2.5}
            />
          )}
          <rect x={imgX + 26} y={imgY + 6} width={28} height={M2_STICK_H - 12} rx={1} fill="var(--pc-art-gunmetal)" />
          <rect x={imgX + 62} y={imgY + 6} width={36} height={M2_STICK_H - 12} rx={1} fill="var(--pc-art-gunmetal)" />
          <rect x={imgX + 106} y={imgY + 6} width={34} height={M2_STICK_H - 12} rx={1} fill="var(--pc-art-gunmetal)" />
          <rect x={pivot.x - 6} y={imgY + 5} width={6} height={M2_STICK_H - 10} fill="var(--pc-art-brass)" />
          <circle cx={imgX + 4} cy={pivot.y} r={3.5} fill="var(--pc-art-ink)" />
        </>
      )}
    </g>
  );
}
