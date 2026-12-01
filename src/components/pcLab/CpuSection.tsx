import { useEffect, useRef, useState } from 'react';
import { getCpuChipBox, type MotherboardSlotData, type PcComponentData } from '../../data/pcLabData';
import { pasteStateFromDuration } from '../../domain/rules/coolerMount';
import type { PcBuildState, PcSlotId, ThermalPasteState } from '../../types/streakbyte';
import { DroppableSlot } from './DroppableSlot';
import { CpuChipSvg } from './svg/CpuChipSvg';
import { CpuCoolerSvg } from './svg/CpuCoolerSvg';
import { CpuSocketLeverSvg } from './svg/CpuSocketLeverSvg';
import { CpuSocketFrameSvg, CpuSocketPlateClosedSvg } from './svg/CpuSocketPlateClosedSvg';
import { CpuSocketPlateOpenSvg } from './svg/CpuSocketPlateOpenSvg';
import { ThermalPasteSvg } from './svg/ThermalPasteSvg';

interface CpuSectionProps {
  cpuSlot: MotherboardSlotData;
  coolerSlot: MotherboardSlotData;
  installedCpuSocket: string;
  pc: PcBuildState;
  draggingComponent: PcComponentData | null;
  hideHints?: boolean;
  disabled: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onToggleLever: () => void;
  onApplyPaste: (durationMs?: number) => void;
  onHoldActiveChange?: (active: boolean) => void;
  onPasteHoldChange?: (hold: { radius: number; state: ThermalPasteState } | null) => void;
}

export function CpuSection({
  cpuSlot,
  coolerSlot,
  installedCpuSocket,
  pc,
  draggingComponent,
  hideHints = false,
  disabled,
  onActivateSlot,
  onToggleLever,
  onApplyPaste,
  onHoldActiveChange,
  onPasteHoldChange,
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

  const updatePasteHold = (next: { radius: number; state: ThermalPasteState } | null) => {
    setPasteHold(next);
    onPasteHoldChange?.(next);
  };

  const stopPasteHold = (commit: boolean) => {
    if (pasteRafRef.current !== null) {
      cancelAnimationFrame(pasteRafRef.current);
      pasteRafRef.current = null;
    }
    const start = pasteStartRef.current;
    pasteStartRef.current = null;
    updatePasteHold(null);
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
    updatePasteHold({ radius: pasteZone.radii.too_little, state: 'too_little' });

    const tick = () => {
      if (pasteStartRef.current === null) return;
      const elapsed = performance.now() - pasteStartRef.current;
      const t = Math.min(1, elapsed / (pasteThresholdsMs.tooMuchMinMs * 1.25));
      const radius =
        pasteZone.radii.too_little +
        t * (pasteZone.radii.too_much - pasteZone.radii.too_little);
      updatePasteHold({
        radius,
        state: pasteStateFromDuration(elapsed, pasteThresholdsMs),
      });
      pasteRafRef.current = requestAnimationFrame(tick);
    };
    pasteRafRef.current = requestAnimationFrame(tick);
  };

  const chipBox = getCpuChipBox(cpuSlot);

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
          hideHints={hideHints}
          onActivate={() => onActivateSlot('CPU')}
        >
          <CpuSocketFrameSvg
            x={cpuSlot.position.x}
            y={cpuSlot.position.y}
            w={cpuSlot.size.w}
            h={cpuSlot.size.h}
          />
          {pc.cpuSocketState === 'cpu_placed' && (
            <g
              key={`cpu-${pc.lastPlacedTick}`}
              className={pc.lastPlacedSlot === 'CPU' ? 'sb-part-snap' : undefined}
            >
              <CpuChipSvg
                id="cpu-chip-installed"
                x={chipBox.x}
                y={chipBox.y}
                size={chipBox.w}
                socket={installedCpuSocket}
                rotation={0}
              />
            </g>
          )}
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
          <rect
            className="sh sh-art"
            x={cpuSlot.position.x}
            y={cpuSlot.position.y}
            width={cpuSlot.size.w}
            height={cpuSlot.size.h}
            pointerEvents="none"
          />
        </DroppableSlot>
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
          hideHints={hideHints}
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
          <CpuSocketFrameSvg
            x={cpuSlot.position.x}
            y={cpuSlot.position.y}
            w={cpuSlot.size.w}
            h={cpuSlot.size.h}
          />
          <CpuChipSvg
            id="cpu-chip-locked"
            x={chipBox.x}
            y={chipBox.y}
            size={chipBox.w}
            socket={installedCpuSocket}
            rotation={0}
          />
          <CpuSocketPlateClosedSvg
            x={cpuSlot.position.x}
            y={cpuSlot.position.y}
            w={cpuSlot.size.w}
            h={cpuSlot.size.h}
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
          <rect
            className="sh sh-art"
            x={coolerSlot.position.x}
            y={coolerSlot.position.y}
            width={coolerSlot.size.w}
            height={coolerSlot.size.h}
            pointerEvents="none"
          />
        </DroppableSlot>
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
    <g
      key={`cooler-${pc.lastPlacedTick}`}
      className={pc.lastPlacedSlot === 'COOLER' ? 'sb-part-snap' : undefined}
    >
      <CpuCoolerSvg
        x={coolerSlot.position.x}
        y={coolerSlot.position.y}
        w={coolerSlot.size.w}
        h={coolerSlot.size.h}
        coolerId={pc.installedCoolerId}
      />
    </g>
  );
}
