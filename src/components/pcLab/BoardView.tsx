import { useState } from 'react';
import { getComponentById, type MotherboardData } from '../../data/pcLabData';
import type { PcBuildState, PcComponentId, PcSlotId, RamSlotId } from '../../types/streakbyte';
import { CpuSection } from './CpuSection';
import { DebugOverlay } from './DebugOverlay';
import { DroppableSlot, StepBadge } from './DroppableSlot';
import { GpuSection } from './GpuSection';
import { M2Section } from './M2Section';
import { RamSection } from './RamSection';

interface BoardViewProps {
  board: MotherboardData;
  pc: PcBuildState;
  draggingPartId: PcComponentId | null;
  showDebug: boolean;
  disabled?: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onToggleLever: () => void;
  onApplyPaste: (durationMs?: number) => void;
  onToggleRamClips: (slotId: RamSlotId) => void;
  onSeatRamStick: (slotId: RamSlotId) => void;
  onRemoveM2Screw: () => void;
  onPressM2Flat: () => void;
  onFastenM2Screw: () => void;
  onToggleGpuLatch: () => void;
  onSeatGpuCard: () => void;
}

const PWR_PIN_ROWS = [0.19, 0.38, 0.57, 0.75];
const PWR_PIN_COLS = [0.22, 0.41, 0.61, 0.8];

export function BoardView({
  board,
  pc,
  draggingPartId,
  showDebug,
  disabled = false,
  onActivateSlot,
  onToggleLever,
  onApplyPaste,
  onToggleRamClips,
  onSeatRamStick,
  onRemoveM2Screw,
  onPressM2Flat,
  onFastenM2Screw,
  onToggleGpuLatch,
  onSeatGpuCard,
}: BoardViewProps) {
  const [holdingCpu, setHoldingCpu] = useState(false);
  const [holdingRam, setHoldingRam] = useState(false);
  const [holdingM2, setHoldingM2] = useState(false);
  const [holdingGpu, setHoldingGpu] = useState(false);

  const draggingComponent = draggingPartId ? getComponentById(draggingPartId) ?? null : null;
  const cpuSlot = board.slots.find((s) => s.slotId === 'CPU');
  const coolerSlot = board.slots.find((s) => s.slotId === 'COOLER');
  const ramSlots = board.slots.filter((s) => s.accepts === 'ram');
  const pwrSlot = board.slots.find((s) => s.slotId === 'PWR');
  const m2Slot = board.slots.find((s) => s.slotId === 'M2');
  const pcieSlot = board.slots.find((s) => s.slotId === 'PCIE');

  const installedCpu = pc.installedCpuId ? getComponentById(pc.installedCpuId) : undefined;
  const installedCpuSocket = installedCpu?.socket ?? board.socket;
  const { rearIo, vrm, chipset, cmos, sata } = board.decorations;

  const isTouchLocked =
    Boolean(draggingPartId) || holdingCpu || holdingRam || holdingM2 || holdingGpu;

  return (
    <svg
      className={isTouchLocked ? 'pcb pcb-touch-locked' : 'pcb'}
      viewBox={`0 0 ${board.viewBox.width} ${board.viewBox.height}`}
      role="group"
      aria-label="Motherboard with slots for CPU, cooler, RAM, M.2 SSD, graphics card and power"
    >
      <rect
        className="bd"
        x={board.boardRect.x}
        y={board.boardRect.y}
        width={board.boardRect.width}
        height={board.boardRect.height}
      />
      {board.mountingHoles.map((hole) => (
        <circle
          key={`${hole.cx}-${hole.cy}`}
          className="hole"
          cx={hole.cx}
          cy={hole.cy}
          r={hole.r}
        />
      ))}

      {/* Rear I/O */}
      <rect
        x={rearIo.x}
        y={rearIo.y}
        width={rearIo.w}
        height={rearIo.h}
        fill="#dfdfdf"
        stroke="#0c0c0c"
        strokeWidth="1.5"
      />
      <g stroke="#666666" strokeWidth="1.5">
        <path
          d={`M${rearIo.x + 4} ${rearIo.y + 18}h${rearIo.w - 8}M${rearIo.x + 4} ${rearIo.y + 36}h${rearIo.w - 8}M${rearIo.x + 4} ${rearIo.y + 54}h${rearIo.w - 8}M${rearIo.x + 4} ${rearIo.y + 72}h${rearIo.w - 8}M${rearIo.x + 4} ${rearIo.y + 90}h${rearIo.w - 8}`}
        />
      </g>
      <text className="lab" x={rearIo.labelPos.x} y={rearIo.labelPos.y}>
        {rearIo.label}
      </text>

      {/* VRM */}
      <rect className="part" x={vrm.x} y={vrm.y} width={vrm.w} height={vrm.h} />
      <text className="lab" x={vrm.labelPos.x} y={vrm.labelPos.y}>
        {vrm.label}
      </text>

      {/* CPU Socket & Cooler Mount */}
      {cpuSlot && coolerSlot && (
        <CpuSection
          cpuSlot={cpuSlot}
          coolerSlot={coolerSlot}
          installedCpuSocket={installedCpuSocket}
          pc={pc}
          draggingComponent={draggingComponent}
          disabled={disabled}
          onActivateSlot={onActivateSlot}
          onToggleLever={onToggleLever}
          onApplyPaste={onApplyPaste}
          onHoldActiveChange={setHoldingCpu}
        />
      )}

      {/* RAM Slots */}
      <RamSection
        ramSlots={ramSlots}
        ramGroup={board.ramGroup}
        ramSeatHoldMs={board.ramSeatHoldMs}
        pc={pc}
        draggingComponent={draggingComponent}
        disabled={disabled}
        onActivateSlot={onActivateSlot}
        onToggleRamClips={onToggleRamClips}
        onSeatRamStick={onSeatRamStick}
        onHoldActiveChange={setHoldingRam}
      />

      {/* 24-pin power */}
      {pwrSlot && (
        <>
          <DroppableSlot
            slot={pwrSlot}
            filledPart={pc.psu ? 'psu' : null}
            draggingComponent={draggingComponent}
            pc={pc}
            hinted={pc.hintSlots.includes('PWR')}
            hintTick={pc.hintTick}
            onActivate={() => onActivateSlot('PWR')}
          >
            <g
              key={`PWR-${pc.psu ? pc.lastPlacedTick : 'empty'}`}
              className={pc.psu && pc.lastPlacedSlot === 'PWR' ? 'sb-part-snap' : undefined}
            >
              <rect
                className="sh"
                x={pwrSlot.position.x}
                y={pwrSlot.position.y}
                width={pwrSlot.size.w}
                height={pwrSlot.size.h}
              />
              <g fill="#f4f7ef" stroke="none" opacity="0.65">
                {PWR_PIN_ROWS.flatMap((ry) =>
                  PWR_PIN_COLS.map((rx) => (
                    <circle
                      key={`${rx}-${ry}`}
                      cx={Math.round(pwrSlot.position.x + pwrSlot.size.w * rx)}
                      cy={Math.round(pwrSlot.position.y + pwrSlot.size.h * ry)}
                      r={3}
                    />
                  )),
                )}
              </g>
            </g>
          </DroppableSlot>
          {pwrSlot.labelPos && (
            <text className="lab" x={pwrSlot.labelPos.x} y={pwrSlot.labelPos.y}>
              {pwrSlot.label}
            </text>
          )}
          {pwrSlot.badge && (
            <StepBadge
              cx={pwrSlot.badge.cx}
              cy={pwrSlot.badge.cy}
              num={pwrSlot.badge.num}
              done={pc.psu}
            />
          )}
        </>
      )}

      {/* M.2 SSD slot */}
      {m2Slot && (
        <M2Section
          m2Slot={m2Slot}
          pc={pc}
          draggingComponent={draggingComponent}
          disabled={disabled}
          onActivateSlot={onActivateSlot}
          onRemoveM2Screw={onRemoveM2Screw}
          onPressM2Flat={onPressM2Flat}
          onFastenM2Screw={onFastenM2Screw}
          onHoldActiveChange={setHoldingM2}
        />
      )}

      {/* Chipset */}
      <rect className="part" x={chipset.x} y={chipset.y} width={chipset.w} height={chipset.h} />
      <g stroke="#555555" strokeWidth="2">
        <path
          d={[12, 24, 36, 48, 60, 72, 84, 96]
            .map((dx) => `M${chipset.x + dx} ${chipset.y + 8}v${chipset.h - 16}`)
            .join('')}
        />
      </g>
      <text className="lab" x={chipset.labelPos.x} y={chipset.labelPos.y}>
        {chipset.label}
      </text>

      {/* PCIe x16 */}
      {pcieSlot && (
        <GpuSection
          pcieSlot={pcieSlot}
          pc={pc}
          draggingComponent={draggingComponent}
          disabled={disabled}
          onActivateSlot={onActivateSlot}
          onToggleGpuLatch={onToggleGpuLatch}
          onSeatGpuCard={onSeatGpuCard}
          onHoldActiveChange={setHoldingGpu}
        />
      )}

      {/* CMOS battery */}
      <circle
        cx={cmos.cx}
        cy={cmos.cy}
        r={cmos.r}
        fill="#dfdfdf"
        stroke="#0c0c0c"
        strokeWidth="1.5"
      />
      <text className="lab" x={cmos.labelPos.x} y={cmos.labelPos.y}>
        {cmos.label}
      </text>

      {/* SATA ports */}
      {sata.ports.map((port) => (
        <rect
          key={`${port.x}-${port.y}`}
          className="part"
          x={port.x}
          y={port.y}
          width={port.w}
          height={port.h}
        />
      ))}
      <text className="lab" x={sata.labelPos.x} y={sata.labelPos.y}>
        {sata.label}
      </text>

      <DebugOverlay board={board} pc={pc} visible={showDebug} />
    </svg>
  );
}
