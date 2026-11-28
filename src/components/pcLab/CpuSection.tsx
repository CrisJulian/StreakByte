import { useEffect, useRef, useState } from 'react';
import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import { pasteStateFromDuration } from '../../domain/rules/coolerMount';
import type { PcBuildState, PcSlotId, ThermalPasteState } from '../../types/streakbyte';
import { DroppableSlot, StepBadge } from './DroppableSlot';
import { CpuChipSvg } from './svg/CpuChipSvg';
import { CpuCoolerSvg } from './svg/CpuCoolerSvg';
import { CpuSocketLeverSvg } from './svg/CpuSocketLeverSvg';
import { CpuSocketPlateClosedSvg } from './svg/CpuSocketPlateClosedSvg';
import { CpuSocketPlateOpenSvg } from './svg/CpuSocketPlateOpenSvg';
import { ThermalPasteSvg } from './svg/ThermalPasteSvg';

interface CpuSectionProps {
  cpuSlot: MotherboardSlotData;
  coolerSlot: MotherboardSlotData;
  installedCpuSocket: string;
  pc: PcBuildState;
  draggingComponent: PcComponentData | null;
  disabled: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onToggleLever: () => void;
  onApplyPaste: (durationMs?: number) => void;
  onHoldActiveChange?: (active: boolean) => void;
}

export function CpuSection({
  cpuSlot,
  coolerSlot,
  installedCpuSocket,
  pc,
  draggingComponent,
  disabled,
  onActivateSlot,
  onToggleLever,
  onApplyPaste,
  onHoldActiveChange,
}: CpuSectionProps) {
  const [pasteHold, setPasteHold] = useState<{
    radius: number;
    state: ThermalPasteState;
  } | null>(null);
  const pasteStartRef = useRef<number | null>(null);
  const pasteRafRef = useRef<number | null>(null);
  const skipNextCoolerClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (pasteRafRef.current !== null) cancelAnimationFrame(pasteRafRef.current);
    };
  }, []);

  const stopPasteHold = (commit: boolean) => {
    if (pasteRafRef.current !== null) {
      cancelAnimationFrame(pasteRafRef.current);
      pasteRafRef.current = null;
    }
    const start = pasteStartRef.current;
    pasteStartRef.current = null;
    setPasteHold(null);
    onHoldActiveChange?.(false);
    if (commit && start !== null) {
      const elapsed = Math.max(50, Math.round(performance.now() - start));
      skipNextCoolerClickRef.current = true;
      onApplyPaste(elapsed);
    }
  };

  const startPasteHold = () => {
    if (
      disabled ||
      !pc.cpu ||
      pc.cooler ||
      pc.selectedPart !== 'thermal_paste' ||
      !coolerSlot.pasteZone ||
      !coolerSlot.pasteThresholdsMs
    ) {
      return;
    }
    const { pasteZone, pasteThresholdsMs } = coolerSlot;
    const start = performance.now();
    pasteStartRef.current = start;
    onHoldActiveChange?.(true);
    setPasteHold({ radius: pasteZone.radii.too_little, state: 'too_little' });

    const tick = () => {
      if (pasteStartRef.current === null) return;
      const elapsed = performance.now() - pasteStartRef.current;
      const t = Math.min(1, elapsed / (pasteThresholdsMs.tooMuchMinMs * 1.25));
      const radius =
        pasteZone.radii.too_little +
        t * (pasteZone.radii.too_much - pasteZone.radii.too_little);
      setPasteHold({
        radius,
        state: pasteStateFromDuration(elapsed, pasteThresholdsMs),
      });
      pasteRafRef.current = requestAnimationFrame(tick);
    };
    pasteRafRef.current = requestAnimationFrame(tick);
  };

  if (!pc.cpu) {
    return (
      <>
        <DroppableSlot
          slot={cpuSlot}
          filledPart={pc.cpuSocketState === 'cpu_placed' ? 'cpu' : null}
          draggingComponent={draggingComponent}
          pc={pc}
          hinted={pc.hintSlots.includes('CPU')}
          hintTick={pc.hintTick}
          onActivate={() => onActivateSlot('CPU')}
        >
          {pc.cpuSocketState === 'lever_down' ? (
            <CpuSocketPlateClosedSvg
              x={cpuSlot.position.x}
              y={cpuSlot.position.y}
              w={cpuSlot.size.w}
              h={cpuSlot.size.h}
              locked={false}
            />
          ) : (
            <CpuSocketPlateOpenSvg
              x={cpuSlot.position.x}
              y={cpuSlot.position.y}
              w={cpuSlot.size.w}
              h={cpuSlot.size.h}
            />
          )}
          {pc.cpuSocketState === 'cpu_placed' && (
            <g
              key={`cpu-${pc.lastPlacedTick}`}
              className={pc.lastPlacedSlot === 'CPU' ? 'sb-part-snap' : undefined}
            >
              <CpuChipSvg
                id="cpu-chip-installed"
                x={cpuSlot.position.x + 25}
                y={cpuSlot.position.y + 17}
                size={100}
                socket={installedCpuSocket}
                rotation={0}
              />
            </g>
          )}
        </DroppableSlot>
        {cpuSlot.badge && (
          <StepBadge
            cx={cpuSlot.badge.cx}
            cy={cpuSlot.badge.cy}
            num={cpuSlot.badge.num}
            done={false}
          />
        )}
        {cpuSlot.labelPos && (
          <text className="lab" x={cpuSlot.labelPos.x} y={cpuSlot.labelPos.y}>
            {pc.cpuSocketState === 'cpu_placed' ? 'CPU seated — lock lever' : cpuSlot.label}
          </text>
        )}
        {cpuSlot.hotspots.lever && (
          <CpuSocketLeverSvg
            hotspot={cpuSlot.hotspots.lever}
            socketState={pc.cpuSocketState}
            disabled={disabled}
            onToggle={onToggleLever}
          />
        )}
      </>
    );
  }

  if (!pc.cooler) {
    return (
      <>
        <DroppableSlot
          slot={coolerSlot}
          filledPart={null}
          draggingComponent={draggingComponent}
          pc={pc}
          hinted={pc.hintSlots.includes('COOLER')}
          hintTick={pc.hintTick}
          onPointerDown={startPasteHold}
          onPointerUp={() => stopPasteHold(true)}
          onPointerCancel={() => stopPasteHold(false)}
          onActivate={() => {
            if (skipNextCoolerClickRef.current) {
              skipNextCoolerClickRef.current = false;
              return;
            }
            onActivateSlot('COOLER');
          }}
        >
          <rect
            className="sh"
            x={coolerSlot.position.x}
            y={coolerSlot.position.y}
            width={coolerSlot.size.w}
            height={coolerSlot.size.h}
          />
          <CpuChipSvg
            id="cpu-chip-locked"
            x={coolerSlot.position.x + 25}
            y={coolerSlot.position.y + 17}
            size={100}
            socket={installedCpuSocket}
            rotation={0}
          />
          <CpuSocketPlateClosedSvg
            x={coolerSlot.position.x}
            y={coolerSlot.position.y}
            w={coolerSlot.size.w}
            h={coolerSlot.size.h}
            locked
          />
          {coolerSlot.pasteZone && (
            <ThermalPasteSvg
              pasteZone={coolerSlot.pasteZone}
              state={pc.thermalPaste}
              liveRadius={pasteHold?.radius}
              previewState={pasteHold?.state}
            />
          )}
        </DroppableSlot>
        {coolerSlot.badge && (
          <StepBadge
            cx={coolerSlot.badge.cx}
            cy={coolerSlot.badge.cy}
            num={coolerSlot.badge.num}
            done={false}
          />
        )}
        {coolerSlot.labelPos && (
          <text className="lab" x={coolerSlot.labelPos.x} y={coolerSlot.labelPos.y}>
            {pc.thermalPaste === 'none' ? 'Apply thermal paste' : coolerSlot.label}
          </text>
        )}
        {cpuSlot.hotspots.lever && (
          <CpuSocketLeverSvg
            hotspot={cpuSlot.hotspots.lever}
            socketState={pc.cpuSocketState}
            disabled
            onToggle={onToggleLever}
          />
        )}
      </>
    );
  }

  return (
    <>
      <g
        key={`cooler-${pc.lastPlacedTick}`}
        className={pc.lastPlacedSlot === 'COOLER' ? 'sb-part-snap' : undefined}
      >
        <CpuCoolerSvg
          x={coolerSlot.position.x}
          y={coolerSlot.position.y}
          w={coolerSlot.size.w}
          h={coolerSlot.size.h}
        />
      </g>
      {coolerSlot.badge && (
        <StepBadge
          cx={coolerSlot.badge.cx}
          cy={coolerSlot.badge.cy}
          num={coolerSlot.badge.num}
          done
        />
      )}
      {coolerSlot.labelPos && (
        <text className="lab" x={coolerSlot.labelPos.x} y={coolerSlot.labelPos.y}>
          {coolerSlot.installedLabel ?? coolerSlot.label}
        </text>
      )}
    </>
  );
}
