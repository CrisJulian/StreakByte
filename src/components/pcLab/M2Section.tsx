import { useEffect, useRef, useState } from 'react';
import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';
import type { PcBuildState, PcSlotId } from '../../types/streakbyte';
import { DroppableSlot, StepBadge } from './DroppableSlot';
import { M2ScrewSvg } from './svg/M2ScrewSvg';
import { M2SsdSvg } from './svg/M2SsdSvg';

interface M2SectionProps {
  m2Slot: MotherboardSlotData;
  pc: PcBuildState;
  draggingComponent: PcComponentData | null;
  disabled: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onRemoveM2Screw: () => void;
  onPressM2Flat: () => void;
  onFastenM2Screw: () => void;
  onHoldActiveChange?: (active: boolean) => void;
}

export function M2Section({
  m2Slot,
  pc,
  draggingComponent,
  disabled,
  onActivateSlot,
  onRemoveM2Screw,
  onPressM2Flat,
  onFastenM2Screw,
  onHoldActiveChange,
}: M2SectionProps) {
  const [m2FlatHold, setM2FlatHold] = useState(0);
  const m2FlatStartRef = useRef<number | null>(null);
  const m2FlatRafRef = useRef<number | null>(null);
  const skipNextM2ClickRef = useRef(false);

  const [m2ScrewHold, setM2ScrewHold] = useState(0);
  const m2ScrewStartRef = useRef<number | null>(null);
  const m2ScrewRafRef = useRef<number | null>(null);
  const skipNextM2ScrewClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (m2FlatRafRef.current !== null) cancelAnimationFrame(m2FlatRafRef.current);
      if (m2ScrewRafRef.current !== null) cancelAnimationFrame(m2ScrewRafRef.current);
    };
  }, []);

  const cancelM2FlatHold = () => {
    if (m2FlatRafRef.current !== null) {
      cancelAnimationFrame(m2FlatRafRef.current);
      m2FlatRafRef.current = null;
    }
    if (m2FlatStartRef.current !== null) {
      onHoldActiveChange?.(false);
    }
    m2FlatStartRef.current = null;
    setM2FlatHold(0);
  };

  const startM2FlatHold = () => {
    if (disabled || draggingComponent || pc.m2State.status !== 'ssd_angled') {
      return;
    }
    const holdMs = m2Slot.pressFlatHoldMs ?? 350;
    const start = performance.now();
    m2FlatStartRef.current = start;
    onHoldActiveChange?.(true);
    setM2FlatHold(0.05);

    const tick = () => {
      if (m2FlatStartRef.current === null) return;
      const elapsed = performance.now() - m2FlatStartRef.current;
      const progress = Math.min(1, elapsed / holdMs);
      if (progress >= 1) {
        cancelM2FlatHold();
        skipNextM2ClickRef.current = true;
        onPressM2Flat();
        return;
      }
      setM2FlatHold(progress);
      m2FlatRafRef.current = requestAnimationFrame(tick);
    };
    m2FlatRafRef.current = requestAnimationFrame(tick);
  };

  const cancelM2ScrewHold = () => {
    if (m2ScrewRafRef.current !== null) {
      cancelAnimationFrame(m2ScrewRafRef.current);
      m2ScrewRafRef.current = null;
    }
    if (m2ScrewStartRef.current !== null) {
      onHoldActiveChange?.(false);
    }
    m2ScrewStartRef.current = null;
    setM2ScrewHold(0);
  };

  const startM2ScrewHold = () => {
    if (disabled || draggingComponent || pc.m2State.screwLocation !== 'standoff') {
      return;
    }
    const isRemoving = pc.m2State.status === 'screw_installed';
    const isFastening = pc.m2State.status === 'ssd_flat';
    if (!isRemoving && !isFastening) return;

    const holdMs = m2Slot.screwHoldMs ?? 500;
    const start = performance.now();
    m2ScrewStartRef.current = start;
    onHoldActiveChange?.(true);
    setM2ScrewHold(0.05);

    const tick = () => {
      if (m2ScrewStartRef.current === null) return;
      const elapsed = performance.now() - m2ScrewStartRef.current;
      const progress = Math.min(1, elapsed / holdMs);
      if (progress >= 1) {
        cancelM2ScrewHold();
        skipNextM2ScrewClickRef.current = true;
        if (isRemoving) {
          onRemoveM2Screw();
        } else {
          onFastenM2Screw();
        }
        return;
      }
      setM2ScrewHold(progress);
      m2ScrewRafRef.current = requestAnimationFrame(tick);
    };
    m2ScrewRafRef.current = requestAnimationFrame(tick);
  };

  return (
    <>
      <DroppableSlot
        slot={m2Slot}
        filledPart={pc.m2 ? 'm2' : null}
        draggingComponent={draggingComponent}
        pc={pc}
        hinted={pc.hintSlots.includes('M2')}
        hintTick={pc.hintTick}
        onPointerDown={startM2FlatHold}
        onPointerUp={cancelM2FlatHold}
        onPointerCancel={cancelM2FlatHold}
        onActivate={() => {
          if (skipNextM2ClickRef.current) {
            skipNextM2ClickRef.current = false;
            return;
          }
          onActivateSlot('M2');
        }}
      >
        <g
          key={`M2-${pc.m2 ? pc.lastPlacedTick : pc.m2State.status}`}
          className={
            pc.m2State.status !== 'screw_installed' && pc.lastPlacedSlot === 'M2'
              ? 'sb-part-snap'
              : undefined
          }
        >
          <rect
            className="sh"
            x={m2Slot.position.x}
            y={m2Slot.position.y}
            width={m2Slot.size.w}
            height={m2Slot.size.h}
          />
        </g>
      </DroppableSlot>
      <M2SsdSvg
        slot={m2Slot}
        m2State={pc.m2State}
        holdProgress={m2FlatHold}
        onPointerDown={startM2FlatHold}
        onPointerUp={cancelM2FlatHold}
        onPointerCancel={cancelM2FlatHold}
        onPressFlat={() => {
          if (skipNextM2ClickRef.current) {
            skipNextM2ClickRef.current = false;
            return;
          }
          onPressM2Flat();
        }}
      />
      {m2Slot.badge && (
        <StepBadge
          cx={m2Slot.badge.cx}
          cy={m2Slot.badge.cy}
          num={m2Slot.badge.num}
          done={pc.m2}
        />
      )}
      {m2Slot.hotspots.standoff && (
        <M2ScrewSvg
          standoff={m2Slot.hotspots.standoff}
          m2State={pc.m2State}
          holdProgress={m2ScrewHold}
          disabled={disabled}
          onPointerDown={startM2ScrewHold}
          onPointerUp={cancelM2ScrewHold}
          onPointerCancel={cancelM2ScrewHold}
          onActivate={() => {
            if (skipNextM2ScrewClickRef.current) {
              skipNextM2ScrewClickRef.current = false;
              return;
            }
            if (pc.m2State.status === 'screw_installed') {
              onRemoveM2Screw();
            } else if (
              pc.m2State.status === 'ssd_flat' &&
              pc.m2State.screwLocation === 'standoff'
            ) {
              onFastenM2Screw();
            }
          }}
        />
      )}
      {m2Slot.labelPos && (
        <text className="lab" x={m2Slot.labelPos.x} y={m2Slot.labelPos.y}>
          {m2Slot.label}
        </text>
      )}
    </>
  );
}
