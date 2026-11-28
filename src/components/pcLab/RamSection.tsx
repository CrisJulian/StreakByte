import { useEffect, useRef, useState } from 'react';
import type { MotherboardData, MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { PcBuildState, PcSlotId, RamSlotId } from '../../types/streakbyte';
import { DroppableSlot, StepBadge } from './DroppableSlot';
import { RamSlotClipsSvg } from './svg/RamSlotClipsSvg';
import { RamStickSvg } from './svg/RamStickSvg';

interface RamSectionProps {
  ramSlots: MotherboardSlotData[];
  ramGroup: MotherboardData['ramGroup'];
  ramSeatHoldMs: number;
  pc: PcBuildState;
  draggingComponent: PcComponentData | null;
  disabled: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onToggleRamClips: (slotId: RamSlotId) => void;
  onSeatRamStick: (slotId: RamSlotId) => void;
  onHoldActiveChange?: (active: boolean) => void;
}

export function RamSection({
  ramSlots,
  ramGroup,
  ramSeatHoldMs,
  pc,
  draggingComponent,
  disabled,
  onActivateSlot,
  onToggleRamClips,
  onSeatRamStick,
  onHoldActiveChange,
}: RamSectionProps) {
  const [ramHold, setRamHold] = useState<{ slotId: RamSlotId; progress: number } | null>(null);
  const ramStartRef = useRef<{ slotId: RamSlotId; start: number } | null>(null);
  const ramRafRef = useRef<number | null>(null);
  const skipNextRamClickRef = useRef<RamSlotId | null>(null);

  useEffect(() => {
    return () => {
      if (ramRafRef.current !== null) cancelAnimationFrame(ramRafRef.current);
    };
  }, []);

  const cancelRamHold = () => {
    if (ramRafRef.current !== null) {
      cancelAnimationFrame(ramRafRef.current);
      ramRafRef.current = null;
    }
    if (ramStartRef.current !== null) {
      onHoldActiveChange?.(false);
    }
    ramStartRef.current = null;
    setRamHold(null);
  };

  const startRamHold = (slotId: RamSlotId) => {
    if (disabled || draggingComponent || pc.ramSlots[slotId] !== 'placed_unseated') {
      return;
    }
    const start = performance.now();
    ramStartRef.current = { slotId, start };
    onHoldActiveChange?.(true);
    setRamHold({ slotId, progress: 0.05 });

    const tick = () => {
      if (!ramStartRef.current || ramStartRef.current.slotId !== slotId) return;
      const elapsed = performance.now() - ramStartRef.current.start;
      const progress = Math.min(1, elapsed / ramSeatHoldMs);
      if (progress >= 1) {
        cancelRamHold();
        skipNextRamClickRef.current = slotId;
        onSeatRamStick(slotId);
        return;
      }
      setRamHold({ slotId, progress });
      ramRafRef.current = requestAnimationFrame(tick);
    };
    ramRafRef.current = requestAnimationFrame(tick);
  };

  const ramCount = Object.keys(pc.ram).length;

  return (
    <>
      {ramSlots.map((slot) => {
        const ramId = slot.slotId as RamSlotId;
        const ramState = pc.ramSlots[ramId];
        const filled = ramState === 'seated' ? 'ram' : null;
        return (
          <g key={slot.id}>
            <DroppableSlot
              slot={slot}
              filledPart={filled}
              draggingComponent={draggingComponent}
              pc={pc}
              hinted={pc.hintSlots.includes(slot.slotId)}
              hintTick={pc.hintTick}
              onPointerDown={() => startRamHold(ramId)}
              onPointerUp={cancelRamHold}
              onPointerCancel={cancelRamHold}
              onActivate={() => {
                if (skipNextRamClickRef.current === ramId) {
                  skipNextRamClickRef.current = null;
                  return;
                }
                onActivateSlot(slot.slotId);
              }}
            >
              <g
                key={`${slot.slotId}-${ramState === 'seated' ? pc.lastPlacedTick : ramState}`}
                className={
                  ramState !== 'clips_closed' && pc.lastPlacedSlot === slot.slotId
                    ? 'sb-part-snap'
                    : undefined
                }
              >
                <rect
                  className="sh"
                  x={slot.position.x}
                  y={slot.position.y}
                  width={slot.size.w}
                  height={slot.size.h}
                />
                <RamStickSvg
                  slotId={ramId}
                  x={slot.position.x}
                  y={slot.position.y}
                  w={slot.size.w}
                  h={slot.size.h}
                  slotState={ramState}
                  holdProgress={ramHold?.slotId === ramId ? ramHold.progress : 0}
                />
              </g>
            </DroppableSlot>
            {slot.hotspots.topClip && slot.hotspots.bottomClip && (
              <RamSlotClipsSvg
                slotId={ramId}
                topClip={slot.hotspots.topClip}
                bottomClip={slot.hotspots.bottomClip}
                slotState={ramState}
                disabled={disabled}
                onToggle={() => onToggleRamClips(ramId)}
              />
            )}
            {slot.labelPos && (
              <text className="lab" x={slot.labelPos.x} y={slot.labelPos.y}>
                {slot.label}
              </text>
            )}
          </g>
        );
      })}
      <text className="lab" x={ramGroup.labelPos.x} y={ramGroup.labelPos.y}>
        {ramGroup.label}
      </text>
      <StepBadge
        cx={ramGroup.badge.cx}
        cy={ramGroup.badge.cy}
        num={ramGroup.badge.num}
        done={ramCount >= 2}
      />
    </>
  );
}
