import { useEffect, useRef } from 'react';
import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { PcBuildState, PcSlotId, RamSlotId } from '../../types/streakbyte';
import { DroppableSlot } from './DroppableSlot';
import { RamSlotClipsSvg } from './svg/RamSlotClipsSvg';
import { RamStickSvg } from './svg/RamStickSvg';

interface RamSectionProps {
  ramSlots: MotherboardSlotData[];
  ramSeatHoldMs: number;
  pc: PcBuildState;
  draggingComponent: PcComponentData | null;
  hideHints?: boolean;
  disabled: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onToggleRamClips: (slotId: RamSlotId) => void;
  onSeatRamStick: (slotId: RamSlotId) => void;
  onRemoveRamStick?: (slotId: RamSlotId) => void;
  onHoldActiveChange?: (active: boolean) => void;
  onHoldStateChange?: (hold: { slotId: RamSlotId; progress: number } | null) => void;
}

export function RamSection({
  ramSlots,
  ramSeatHoldMs,
  pc,
  draggingComponent,
  hideHints = false,
  disabled,
  onActivateSlot,
  onToggleRamClips,
  onSeatRamStick,
  onRemoveRamStick,
  onHoldActiveChange,
  onHoldStateChange,
}: RamSectionProps) {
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
    onHoldStateChange?.(null);
  };

  const startRamHold = (slotId: RamSlotId) => {
    if (disabled || draggingComponent || pc.ramSlots[slotId] !== 'placed_unseated') {
      return;
    }
    const start = performance.now();
    ramStartRef.current = { slotId, start };
    onHoldActiveChange?.(true);
    onHoldStateChange?.({ slotId, progress: 0.05 });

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
      onHoldStateChange?.({ slotId, progress });
      ramRafRef.current = requestAnimationFrame(tick);
    };
    ramRafRef.current = requestAnimationFrame(tick);
  };

  return (
    <>
      {ramSlots.map((slot) => {
        const ramId = slot.slotId as RamSlotId;
        const ramState = pc.ramSlots[ramId];
        const filled = ramState === 'seated' ? 'ram' : null;
        return (
          <DroppableSlot
            key={slot.id}
            slot={slot}
            filledPart={filled}
            draggingComponent={draggingComponent}
            pc={pc}
            hinted={pc.hintSlots.includes(slot.slotId)}
            hintTick={pc.hintTick}
            hideHints={hideHints}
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
              <RamStickSvg
                slotId={ramId}
                x={slot.position.x}
                y={slot.position.y}
                w={slot.size.w}
                h={slot.size.h}
                slotState={ramState}
              />
              <rect
                className="sh sh-art"
                x={slot.position.x}
                y={slot.position.y}
                width={slot.size.w}
                height={slot.size.h}
                pointerEvents="none"
              />
            </g>
          </DroppableSlot>
        );
      })}
      {ramSlots.map((slot) => {
        const ramId = slot.slotId as RamSlotId;
        const ramState = pc.ramSlots[ramId];
        if (!slot.hotspots.topClip || !slot.hotspots.bottomClip) return null;
        return (
          <RamSlotClipsSvg
            key={`clips-${slot.id}`}
            slotId={ramId}
            topClip={slot.hotspots.topClip}
            bottomClip={slot.hotspots.bottomClip}
            slotState={ramState}
            disabled={disabled}
            onToggle={() => onToggleRamClips(ramId)}
            onRemove={onRemoveRamStick ? () => onRemoveRamStick(ramId) : undefined}
          />
        );
      })}
    </>
  );
}
