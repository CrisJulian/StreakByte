import { useEffect, useRef, useState } from 'react';
import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { PcBuildState, PcSlotId } from '../../types/streakbyte';
import { DroppableSlot, StepBadge } from './DroppableSlot';
import { GpuCardSvg } from './svg/GpuCardSvg';
import { PcieLatchSvg } from './svg/PcieLatchSvg';

interface GpuSectionProps {
  pcieSlot: MotherboardSlotData;
  pc: PcBuildState;
  draggingComponent: PcComponentData | null;
  disabled: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onToggleGpuLatch: () => void;
  onSeatGpuCard: () => void;
  onHoldActiveChange?: (active: boolean) => void;
}

export function GpuSection({
  pcieSlot,
  pc,
  draggingComponent,
  disabled,
  onActivateSlot,
  onToggleGpuLatch,
  onSeatGpuCard,
  onHoldActiveChange,
}: GpuSectionProps) {
  const [gpuHold, setGpuHold] = useState(0);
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
    setGpuHold(0);
  };

  const startGpuHold = () => {
    if (disabled || draggingComponent || pcieSlot.slotId !== 'PCIE' || pc.gpuState.status !== 'placed_unseated') {
      return;
    }
    const holdMs = pcieSlot.seatHoldMs ?? 450;
    const start = performance.now();
    gpuStartRef.current = start;
    onHoldActiveChange?.(true);
    setGpuHold(0.05);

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
      setGpuHold(progress);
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
            className="sh"
            x={pcieSlot.position.x}
            y={pcieSlot.position.y}
            width={pcieSlot.size.w}
            height={pcieSlot.size.h}
          />
        </g>
      </DroppableSlot>
      <GpuCardSvg
        slot={pcieSlot}
        gpuState={pc.gpuState}
        holdProgress={gpuHold}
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
      {pcieSlot.badge && (
        <StepBadge
          cx={pcieSlot.badge.cx}
          cy={pcieSlot.badge.cy}
          num={pcieSlot.badge.num}
          done={pc.gpu}
        />
      )}
      {pcieSlot.hotspots.latch && (
        <PcieLatchSvg
          latch={pcieSlot.hotspots.latch}
          latchOpenDeg={pcieSlot.latchOpenDeg ?? 42}
          gpuState={pc.gpuState}
          disabled={disabled}
          onToggle={onToggleGpuLatch}
        />
      )}
      {pcieSlot.labelPos && (
        <text className="lab" x={pcieSlot.labelPos.x} y={pcieSlot.labelPos.y}>
          {pcieSlot.label}
        </text>
      )}
    </>
  );
}
