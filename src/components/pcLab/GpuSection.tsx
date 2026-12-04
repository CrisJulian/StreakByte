import { useEffect, useRef } from 'react';
import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { PcBuildState, PcSlotId } from '../../types/streakbyte';
import { DroppableSlot } from './DroppableSlot';
import { GpuCardSvg } from './svg/GpuCardSvg';
import { PcieLatchSvg } from './svg/PcieLatchSvg';

interface GpuSectionProps {
  pcieSlot: MotherboardSlotData;
  pc: PcBuildState;
  draggingComponent: PcComponentData | null;
  hideHints?: boolean;
  disabled: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onToggleGpuLatch: () => void;
  onSeatGpuCard: () => void;
  onHoldActiveChange?: (active: boolean) => void;
  onHoldStateChange?: (progress: number) => void;
}

export function GpuSection({
  pcieSlot,
  pc,
  draggingComponent,
  hideHints = false,
  disabled,
  onActivateSlot,
  onToggleGpuLatch,
  onSeatGpuCard,
  onHoldActiveChange,
  onHoldStateChange,
}: GpuSectionProps) {
  const gpuStartRef = useRef<number | null>(null);
  const gpuRafRef = useRef<number | null>(null);
  const skipNextGpuClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (gpuRafRef.current !== null) cancelAnimationFrame(gpuRafRef.current);
    };
  }, []);

  const cancelGpuHold = () => {
    if (gpuRafRef.current !== null) {
      cancelAnimationFrame(gpuRafRef.current);
      gpuRafRef.current = null;
    }
    if (gpuStartRef.current !== null) {
      onHoldActiveChange?.(false);
    }
    gpuStartRef.current = null;
    onHoldStateChange?.(0);
  };

  const startGpuHold = () => {
    if (disabled || draggingComponent || pcieSlot.slotId !== 'PCIE' || pc.gpuState.status !== 'placed_unseated') {
      return;
    }
    const holdMs = pcieSlot.seatHoldMs ?? 450;
    const start = performance.now();
    gpuStartRef.current = start;
    onHoldActiveChange?.(true);
    onHoldStateChange?.(0.05);

    const tick = () => {
      if (gpuStartRef.current === null) return;
      const elapsed = performance.now() - gpuStartRef.current;
      const progress = Math.min(1, elapsed / holdMs);
      if (progress >= 1) {
        cancelGpuHold();
        skipNextGpuClickRef.current = true;
        onSeatGpuCard();
        return;
      }
      onHoldStateChange?.(progress);
      gpuRafRef.current = requestAnimationFrame(tick);
    };
    gpuRafRef.current = requestAnimationFrame(tick);
  };

  return (
    <>
      <DroppableSlot
        slot={pcieSlot}
        filledPart={pc.gpu ? 'gpu' : null}
        draggingComponent={draggingComponent}
        pc={pc}
        hinted={pc.hintSlots.includes('PCIE')}
        hintTick={pc.hintTick}
        hideHints={hideHints}
        onPointerDown={startGpuHold}
        onPointerUp={cancelGpuHold}
        onPointerCancel={cancelGpuHold}
        onActivate={() => {
          if (skipNextGpuClickRef.current) {
            skipNextGpuClickRef.current = false;
            return;
          }
          if (pc.gpuState.status === 'placed_unseated' && !pc.selectedPart) {
            onSeatGpuCard();
            return;
          }
          onActivateSlot('PCIE');
        }}
      >
        <g
          key={`PCIE-${pc.gpu ? pc.lastPlacedTick : pc.gpuState.status}`}
          className={
            pc.gpuState.status !== 'latch_closed' && pc.lastPlacedSlot === 'PCIE'
              ? 'sb-part-snap'
              : undefined
          }
        >
          <rect
            className="sh sh-art"
            x={pcieSlot.position.x}
            y={pcieSlot.position.y}
            width={pcieSlot.size.w}
            height={pcieSlot.size.h}
          />
        </g>
      </DroppableSlot>
      {pcieSlot.hotspots.latch && (
        <PcieLatchSvg
          latch={pcieSlot.hotspots.latch}
          latchOpenDeg={pcieSlot.latchOpenDeg ?? 42}
          gpuState={pc.gpuState}
          disabled={disabled}
          onToggle={onToggleGpuLatch}
        />
      )}
      <GpuCardSvg
        slot={pcieSlot}
        gpuState={pc.gpuState}
        onPointerDown={startGpuHold}
        onPointerUp={cancelGpuHold}
        onPointerCancel={cancelGpuHold}
        onSeat={() => {
          if (skipNextGpuClickRef.current) {
            skipNextGpuClickRef.current = false;
            return;
          }
          onSeatGpuCard();
        }}
      />
    </>
  );
}
