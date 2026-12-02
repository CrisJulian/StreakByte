import type { ReactNode, Ref } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { getCpuChipBox, type MotherboardSlotData, type PcComponentData } from '../../data/pcLabData';
import type { PcBuildState } from '../../types/streakbyte';
import { CpuChipSvg } from './svg/CpuChipSvg';
import { ThermalPasteSvg } from './svg/ThermalPasteSvg';

export interface DroppableSlotProps {
  slot: MotherboardSlotData;
  filledPart: PcComponentData['type'] | null;
  draggingComponent: PcComponentData | null;
  pc: PcBuildState;
  hinted: boolean;
  hintTick: number;
  hideHints?: boolean;
  onActivate: () => void;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
  children: ReactNode;
}

export function DroppableSlot({
  slot,
  filledPart,
  draggingComponent,
  pc,
  hinted,
  hintTick,
  hideHints = false,
  onActivate,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  children,
}: DroppableSlotProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `pc-slot-${slot.slotId}`,
    data: { slotId: slot.slotId },
  });

  const acceptsDragging =
    Boolean(draggingComponent) &&
    (draggingComponent?.type === slot.accepts ||
      (draggingComponent?.type === 'paste' && slot.slotId === 'COOLER') ||
      (draggingComponent?.type === 'screw' && slot.slotId === 'M2'));

  const isValidTarget = !hideHints && acceptsDragging && !filledPart;

  const classes = [
    'slot',
    filledPart ? 'filled' : '',
    isValidTarget ? 'valid-target' : '',
    isOver && !filledPart ? 'over' : '',
    !hideHints && hinted ? 'hint' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const { x, y } = slot.position;
  const { w, h } = slot.size;
  const dz = slot.hotspots.dropzone;

  return (
    <g
      key={hinted ? `${slot.slotId}-${hintTick}` : slot.slotId}
      ref={setNodeRef as unknown as Ref<SVGGElement>}
      className={classes}
      data-slot={slot.slotId}
      data-part={filledPart ?? undefined}
      tabIndex={0}
      role="button"
      aria-label={slot.ariaLabel}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      }}
    >
      {/* Interactive dropzone hit target matching calibrated JSON dropzone bounds */}
      <rect
        data-dropzone={slot.slotId}
        x={dz.x}
        y={dz.y}
        width={dz.w}
        height={dz.h}
        fill="transparent"
      />
      {children}
      {isOver && draggingComponent && !filledPart && (
        <g pointerEvents="none" data-ghost-slot={slot.slotId}>
          {draggingComponent.type === 'cpu' && slot.accepts === 'cpu' ? (() => {
            const chipBox = getCpuChipBox(slot);
            return (
              <CpuChipSvg
                id={`ghost-${draggingComponent.id}`}
                x={chipBox.x}
                y={chipBox.y}
                size={chipBox.w}
                socket={draggingComponent.socket ?? 'AM5'}
                rotation={pc.cpuRotation}
                ghost
              />
            );
          })() : draggingComponent.type === 'paste' && slot.pasteZone ? (
            <ThermalPasteSvg
              id="ghost-thermal-paste"
              pasteZone={slot.pasteZone}
              state="good"
              ghost
            />
          ) : draggingComponent.type === 'screw' && slot.hotspots.standoff ? (
            <circle
              cx={slot.hotspots.standoff.cx}
              cy={slot.hotspots.standoff.cy}
              r={8}
              fill={draggingComponent.swatch}
              opacity={0.75}
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
          ) : (
            <rect
              x={x + 2}
              y={y + 2}
              width={Math.max(4, w - 4)}
              height={Math.max(4, h - 4)}
              fill={draggingComponent.swatch}
              opacity={0.38}
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
          )}
        </g>
      )}
    </g>
  );
}

interface StepBadgeProps {
  cx: number;
  cy: number;
  num: number;
  done: boolean;
}

export function StepBadge({ cx, cy, num, done }: StepBadgeProps) {
  return (
    <g className={`badge ${done ? 'done' : ''}`} pointerEvents="none">
      <circle cx={cx} cy={cy} r={12} />
      {done ? (
        <path d={`m${cx - 6} ${cy} 4 4 8-8`} />
      ) : (
        <text x={cx} y={cy + 5}>
          {num}
        </text>
      )}
    </g>
  );
}
