import { useState } from 'react';
import { getComponentById, type CaseSpec } from '../../../data/pcLabData';
import type { PcBuildState, PcComponentId, RamSlotId } from '../../../types/streakbyte';
import { CPU_AM5_IMAGE_HREF, CPU_LGA1700_IMAGE_HREF } from './CpuChipSvg';
import { COOLER_STANDARD_IMAGE_HREF, COOLER_TALL_IMAGE_HREF } from './CpuCoolerSvg';
import { M2_NVME_IMAGE_HREF } from './M2SsdSvg';

export const MOUNTED_BOARD_IMAGE_HREF = '/art/pc-lab/board-base.webp';

interface MountedBoardSvgProps {
  pcCase: CaseSpec;
  pc: PcBuildState;
  hasClearanceError: boolean;
}

const RAM_ORDER: RamSlotId[] = ['A1', 'A2', 'B1', 'B2'];

export function MountedBoardSvg({ pcCase, pc, hasClearanceError }: MountedBoardSvgProps) {
  const [boardImgFailed, setBoardImgFailed] = useState(false);
  const [cpuImgFailed, setCpuImgFailed] = useState(false);
  const [coolerImgFailed, setCoolerImgFailed] = useState(false);
  const [m2ImgFailed, setM2ImgFailed] = useState(false);

  const { motherboardBay, gpuBracket, frontPanelRect } = pcCase;
  const { boardStatus } = pc.caseState;

  if (boardStatus === 'not_placed') {
    return (
      <g id="case-board-standoffs-empty" pointerEvents="none">
        {motherboardBay.standoffs.map((st) => (
          <circle
            key={st.id}
            cx={st.cx}
            cy={st.cy}
            r={4}
            fill="#eab308"
            stroke="#0b1020"
            strokeWidth={1.2}
          />
        ))}
      </g>
    );
  }

  const { boardRect } = motherboardBay;
  const { gpuBar } = gpuBracket;

  const coolerComp = pc.installedCoolerId ? getComponentById(pc.installedCoolerId) : undefined;
  const coolerHeightMm = coolerComp?.dimensionsMm?.h ?? 0;
  const coolerOverflow = pc.cooler && coolerHeightMm > pcCase.maxCoolerHeightMm;
  const isTallCooler = pc.installedCoolerId === 'cooler_tall_am5';
  const maxCoolerPx = 74;
  const coolerPixelH = pc.cooler
    ? Math.max(28, Math.round(maxCoolerPx * (coolerHeightMm / pcCase.maxCoolerHeightMm)))
    : 0;
  const socketCx = boardRect.x + Math.round(boardRect.w * 0.492);
  const socketCy = boardRect.y + Math.round(boardRect.h * 0.349);
  const coolerW = Math.round(boardRect.w * (isTallCooler ? 0.275 : 0.235));
  const cpuSize = Math.round(boardRect.w * 0.16);
  const isLgaCpu = pc.installedCpuId === 'cpu_lga1700';

  const gpuStatus = pc.gpuState.status;
  const gpuPresent =
    gpuStatus === 'placed_unseated' || gpuStatus === 'seated' || gpuStatus === 'bracket_secured';
  const gpuCompId = (pc.gpuState.installedGpuId ?? 'gpu') as PcComponentId;
  const gpuComp = pc.gpuState.installedGpuId ? getComponentById(gpuCompId) : undefined;
  const gpuLengthMm = gpuComp?.lengthMm ?? 260;
  const gpuOverflow = gpuPresent && gpuLengthMm > pcCase.maxGpuLengthMm;
  const maxGpuClearancePx = Math.max(gpuBar.w, frontPanelRect.x - gpuBar.x - 4);
  const renderedGpuW = gpuPresent
    ? Math.max(120, Math.round(maxGpuClearancePx * (gpuLengthMm / pcCase.maxGpuLengthMm)))
    : 0;
  const gpuFanCount = gpuComp?.fanCount ?? 2;

  const m2Status = pc.m2State.status;
  const m2Present = m2Status === 'ssd_angled' || m2Status === 'ssd_flat' || m2Status === 'secured';
  const m2X = boardRect.x + Math.round(boardRect.w * 0.194);
  const m2Y = boardRect.y + Math.round(boardRect.h * 0.586);
  const m2W = Math.round(boardRect.w * 0.415);
  const m2H = Math.round(boardRect.h * 0.085);
  const m2CapW = Number((m2H * (453 / 133)).toFixed(2));
  const m2ClipLeftId = `case-mounted-m2-left-${pcCase.id}`;
  const m2ClipRightId = `case-mounted-m2-right-${pcCase.id}`;

  return (
    <g id="case-board-mounted" data-board-status={boardStatus} pointerEvents="none">
      {/* Mounted Micro-ATX PCB frame (:scope > rect invariant preserved for MountedBoardSvg tests) */}
      <rect
        x={boardRect.x}
        y={boardRect.y}
        width={boardRect.w}
        height={boardRect.h}
        rx={4}
        fill="var(--pc-art-pcb)"
        stroke={
          hasClearanceError ? '#ef4444' : boardStatus === 'board_secured' ? '#34d399' : '#22d3ee'
        }
        strokeWidth={2}
      />

      {!boardImgFailed && (
        <image
          data-art="case-board-photo"
          href={MOUNTED_BOARD_IMAGE_HREF}
          x={boardRect.x + 2}
          y={boardRect.y + 2}
          width={boardRect.w - 4}
          height={boardRect.h - 4}
          preserveAspectRatio="xMidYMid meet"
          onError={() => setBoardImgFailed(true)}
        />
      )}

      {/* CPU & Cooler centered over real socket */}
      {pc.cooler ? (
        <g>
          <rect
            data-mounted-cooler={pc.installedCoolerId ?? 'cooler'}
            data-cooler-height-mm={coolerHeightMm}
            data-clearance-overflow={coolerOverflow ? 'true' : 'false'}
            x={socketCx - Math.round(coolerW / 2)}
            y={socketCy - Math.round(coolerPixelH / 2)}
            width={coolerW}
            height={coolerPixelH}
            rx={3}
            fill={coolerOverflow ? 'rgba(127, 29, 29, 0.55)' : 'transparent'}
            stroke={coolerOverflow ? '#ef4444' : 'none'}
            strokeWidth={coolerOverflow ? 2 : 0}
          />
          {!coolerImgFailed ? (
            <image
              data-art="case-mounted-cooler"
              href={isTallCooler ? COOLER_TALL_IMAGE_HREF : COOLER_STANDARD_IMAGE_HREF}
              x={socketCx - Math.round(coolerW / 2)}
              y={socketCy - Math.round(coolerW / 2)}
              width={coolerW}
              height={coolerW}
              preserveAspectRatio="xMidYMid meet"
              onError={() => setCoolerImgFailed(true)}
            />
          ) : (
            <rect
              x={socketCx - Math.round(coolerW / 2)}
              y={socketCy - Math.round(coolerW / 2)}
              width={coolerW}
              height={coolerW}
              rx={3}
              fill="var(--pc-art-gunmetal)"
              stroke="var(--pc-art-silver)"
              strokeWidth={1.4}
            />
          )}
        </g>
      ) : pc.cpu ? (
        <g>
          <rect
            data-mounted-cpu={pc.installedCpuId ?? 'cpu_am5'}
            x={socketCx - Math.round(cpuSize / 2)}
            y={socketCy - Math.round(cpuSize / 2)}
            width={cpuSize}
            height={cpuSize}
            rx={2}
            fill="var(--pc-art-silver)"
            stroke="var(--pc-art-ink)"
            strokeWidth={1.2}
          />
          {!cpuImgFailed && (
            <image
              data-art="case-mounted-cpu"
              href={isLgaCpu ? CPU_LGA1700_IMAGE_HREF : CPU_AM5_IMAGE_HREF}
              x={socketCx - Math.round(cpuSize / 2)}
              y={socketCy - Math.round(cpuSize / 2)}
              width={cpuSize}
              height={cpuSize}
              preserveAspectRatio="xMidYMid meet"
              onError={() => setCpuImgFailed(true)}
            />
          )}
        </g>
      ) : (
        <rect
          data-mounted-cpu="missing"
          x={socketCx - 22}
          y={socketCy - 18}
          width={44}
          height={36}
          rx={2}
          fill="var(--pc-art-ink)"
          stroke="var(--pc-art-gunmetal)"
          strokeWidth={1.2}
          strokeDasharray="3 2"
        />
      )}

      {/* RAM sticks aligned to DIMM slots on board-base photo */}
      {RAM_ORDER.map((slotId, idx) => {
        const slotState = pc.ramSlots[slotId];
        const rx = boardRect.x + Math.round(boardRect.w * (0.713 + idx * 0.0385));
        const ry = boardRect.y + Math.round(boardRect.h * 0.072);
        const rw = Math.max(5, Math.round(boardRect.w * 0.026));
        const rh = Math.round(boardRect.h * 0.555);
        const seated = slotState === 'seated';
        const unseated = slotState === 'placed_unseated';
        if (!seated && !unseated) return null;
        const drawY = seated ? ry : ry - 3;
        return (
          <g key={`mounted-ram-slot-${slotId}`} data-mounted-ram={slotId} data-ram-state={slotState}>
            <rect
              x={rx}
              y={drawY}
              width={rw}
              height={rh}
              rx={1}
              fill="var(--pc-art-ram-body)"
              stroke={seated ? 'var(--pc-art-ink)' : 'var(--pc-state-active)'}
              strokeWidth={1}
              strokeDasharray={seated ? undefined : '2 2'}
            />
            <rect
              x={rx + rw * 0.3}
              y={drawY + 2}
              width={Math.max(1.5, rw * 0.4)}
              height={rh - 4}
              fill="var(--pc-art-ram-highlight)"
              opacity={0.7}
            />
          </g>
        );
      })}

      {/* M.2 SSD spanning real M.2 silkscreen */}
      {m2Present && (
        <g data-mounted-m2={m2Status}>
          {!m2ImgFailed ? (
            <>
              <defs>
                <clipPath id={m2ClipLeftId}>
                  <rect x={m2X} y={m2Y} width={Math.round(m2W * 0.48)} height={m2H} />
                </clipPath>
                <clipPath id={m2ClipRightId}>
                  <rect
                    x={m2X + Math.round(m2W * 0.48)}
                    y={m2Y}
                    width={m2W - Math.round(m2W * 0.48)}
                    height={m2H}
                  />
                </clipPath>
              </defs>
              <rect
                x={m2X + 10}
                y={m2Y + 0.5}
                width={m2W - 20}
                height={m2H - 1}
                fill="var(--pc-art-m2-pcb)"
              />
              <rect
                x={m2X + 10}
                y={m2Y + m2H * 0.14}
                width={m2W - 20}
                height={m2H * 0.64}
                fill="var(--pc-art-m2-label)"
              />
              <image
                href={M2_NVME_IMAGE_HREF}
                x={m2X}
                y={m2Y}
                width={m2CapW}
                height={m2H}
                preserveAspectRatio="xMidYMid meet"
                clipPath={`url(#${m2ClipLeftId})`}
                onError={() => setM2ImgFailed(true)}
              />
              <image
                href={M2_NVME_IMAGE_HREF}
                x={Number((m2X + m2W - m2CapW).toFixed(2))}
                y={m2Y}
                width={m2CapW}
                height={m2H}
                preserveAspectRatio="xMidYMid meet"
                clipPath={`url(#${m2ClipRightId})`}
                onError={() => setM2ImgFailed(true)}
              />
            </>
          ) : (
            <rect
              x={m2X}
              y={m2Y + 4}
              width={m2W}
              height={m2H - 8}
              rx={1.5}
              fill={m2Status === 'secured' ? 'var(--pc-art-pcb)' : 'var(--pc-art-case-mid)'}
              stroke={m2Status === 'secured' ? 'var(--pc-state-ok)' : 'var(--pc-state-warn)'}
              strokeWidth={1.2}
              strokeDasharray={m2Status === 'secured' ? undefined : '3 2'}
            />
          )}
        </g>
      )}

      {/* GPU clearance shroud & rear bracket anchored flush at gpuBar.x */}
      {gpuPresent && (
        <g>
          <rect
            data-mounted-gpu={pc.gpuState.installedGpuId ?? 'gpu'}
            data-gpu-length-mm={gpuLengthMm}
            data-clearance-overflow={gpuOverflow ? 'true' : 'false'}
            x={gpuBar.x}
            y={gpuBar.y}
            width={renderedGpuW}
            height={gpuBar.h}
            rx={3}
            fill={gpuOverflow ? '#5c1818' : 'var(--pc-art-gpu-shroud)'}
            stroke={
              gpuOverflow
                ? 'var(--pc-state-error)'
                : pc.gpuState.bracketSecured
                  ? 'var(--pc-state-ok)'
                  : 'var(--pc-state-active)'
            }
            strokeWidth={gpuOverflow ? 2 : 1.5}
          />
          <rect
            x={gpuBar.x + 1}
            y={gpuBar.y + 1}
            width={6}
            height={gpuBar.h - 2}
            rx={1.5}
            fill="var(--pc-art-silver)"
          />
          <rect
            x={gpuBar.x + 10}
            y={gpuBar.y + 3}
            width={Math.max(20, renderedGpuW - 14)}
            height={3.5}
            rx={1}
            fill="var(--pc-art-gpu-fin)"
          />
          <rect
            x={gpuBar.x + 10}
            y={gpuBar.y + 8}
            width={Math.max(20, renderedGpuW - 14)}
            height={gpuBar.h - 11}
            rx={2}
            fill="var(--pc-art-gpu-fan)"
          />
          {Array.from({ length: gpuFanCount }, (_, idx) => {
            const availW = Math.max(24, renderedGpuW - 22);
            const segW = availW / gpuFanCount;
            const ventW = Math.max(18, segW - 8);
            const ventX = gpuBar.x + 13 + idx * segW + (segW - ventW) / 2;
            return (
              <rect
                key={`case-gpu-vent-${idx}`}
                x={Number(ventX.toFixed(1))}
                y={gpuBar.y + 11}
                width={Number(ventW.toFixed(1))}
                height={gpuBar.h - 17}
                rx={3}
                fill="var(--pc-art-case-mid)"
                opacity={0.75}
              />
            );
          })}
        </g>
      )}
    </g>
  );
}
