import { useEffect, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { CornerBrackets } from '../../components/ByteMascotSvg';
import { Icon } from '../../components/Icon';
import { BoardView } from '../../components/pcLab/BoardView';
import { CpuChipSvg } from '../../components/pcLab/svg/CpuChipSvg';
import { LESSON_XP_BY_KEY } from '../../data/curriculum';
import {
  DEFAULT_MOTHERBOARD,
  getComponentById,
  PC_COMPONENTS,
  type PcComponentData,
} from '../../data/pcLabData';
import { getCoolerSubSteps } from '../../domain/rules/coolerMount';
import { getCpuSubSteps, isCpuAligned } from '../../domain/rules/cpuSocket';
import { getGpuSubSteps } from '../../domain/rules/gpuSlot';
import { getM2SubSteps } from '../../domain/rules/m2Slot';
import {
  hasNextPcHint,
  installedPcPartsCount,
  isPcHintUsedForCurrentStep,
  TOTAL_PC_PARTS,
} from '../../domain/rules/pcBuild';
import { committedRamCount, getRamSubSteps } from '../../domain/rules/ramSlot';
import { calculateTotalXp, LAB_HINT_COST_XP } from '../../domain/rules/xp';
import { useStreakByteStore } from '../../store/useStreakByteStore';
import type { CpuRotation, PcComponentId, PcSlotId } from '../../types/streakbyte';

const pointerFirstCollision: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  return pointerHits.length > 0 ? pointerHits : rectIntersection(args);
};

interface PcStep {
  id: string;
  label: string;
  done: boolean;
}

interface DraggablePartButtonProps {
  part: PcComponentData;
  label: string;
  selected: boolean;
  disabled: boolean;
  cpuRotation?: CpuRotation;
  buttonClassName?: string;
  onSelect: () => void;
  onRotateCpu?: () => void;
}

function DraggablePartButton({
  part,
  label,
  selected,
  disabled,
  cpuRotation,
  buttonClassName,
  onSelect,
  onRotateCpu,
}: DraggablePartButtonProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pc-part-${part.id}`,
    data: { partId: part.id },
    disabled,
  });

  const isCpu = part.type === 'cpu';

  return (
    <div className="flex items-stretch gap-1">
      <button
        ref={setNodeRef}
        type="button"
        disabled={disabled}
        {...attributes}
        {...listeners}
        aria-pressed={selected}
        onClick={onSelect}
        className={`flex-1 flex items-center gap-2 min-h-9 px-2.5 border font-bold text-[11px] text-left cursor-pointer transition-colors ${isDragging ? 'touch-none opacity-40' : 'touch-pan-y'} select-none [-webkit-touch-callout:none] ${disabled ? 'opacity-45 cursor-not-allowed pointer-events-none' : ''
          } ${selected
            ? 'border-cyan bg-you text-ink'
            : 'border-line bg-panel hover:border-ink hover:bg-panel2'
          } ${buttonClassName ?? ''}`}
      >
        <i
          className="w-[18px] h-3 flex-none border border-ink/50"
          style={{ background: part.swatch }}
        />
        <span className="truncate">{label}</span>
      </button>
      {isCpu && onRotateCpu && (
        <button
          type="button"
          disabled={disabled}
          onClick={onRotateCpu}
          aria-label={`Rotate ${part.name} graphic`}
          title={`Rotate ${part.name} 90° (R)`}
          className="flex items-center justify-center w-9 min-h-9 border border-line bg-panel hover:border-ink hover:bg-panel2 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <svg width="26" height="26" viewBox="0 0 36 36" aria-hidden="true">
            <CpuChipSvg
              id={`tray-chip-${part.id}`}
              x={3}
              y={3}
              size={30}
              socket={part.socket ?? 'AM5'}
              rotation={cpuRotation ?? 0}
            />
          </svg>
        </button>
      )}
    </div>
  );
}

export function PcBuildLab() {
  const pc = useStreakByteStore((s) => s.pc);
  const labSessionMode = useStreakByteStore((s) => s.labSessionMode);
  const labTimedOut = useStreakByteStore((s) => s.labTimedOut);
  const completions = useStreakByteStore((s) => s.completions);
  const labBonusXp = useStreakByteStore((s) => s.labBonusXp);
  const xpSpent = useStreakByteStore((s) => s.xpSpent);
  const selectPcPart = useStreakByteStore((s) => s.selectPcPart);
  const placePcPart = useStreakByteStore((s) => s.placePcPart);
  const toggleCpuLever = useStreakByteStore((s) => s.toggleCpuLever);
  const rotateCpu = useStreakByteStore((s) => s.rotateCpu);
  const applyThermalPaste = useStreakByteStore((s) => s.applyThermalPaste);
  const wipeThermalPaste = useStreakByteStore((s) => s.wipeThermalPaste);
  const toggleRamClips = useStreakByteStore((s) => s.toggleRamClips);
  const seatRamStick = useStreakByteStore((s) => s.seatRamStick);
  const removeM2Screw = useStreakByteStore((s) => s.removeM2Screw);
  const pressM2Flat = useStreakByteStore((s) => s.pressM2Flat);
  const fastenM2Screw = useStreakByteStore((s) => s.fastenM2Screw);
  const toggleGpuLatch = useStreakByteStore((s) => s.toggleGpuLatch);
  const seatGpuCard = useStreakByteStore((s) => s.seatGpuCard);
  const triggerPcHint = useStreakByteStore((s) => s.triggerPcHint);
  const completePcBuild = useStreakByteStore((s) => s.completePcBuild);

  const [draggingPart, setDraggingPart] = useState<PcComponentId | null>(null);
  const [showDebug, setShowDebug] = useState(false);

  const isDev = import.meta.env.DEV;
  const cpuSeatedOrLocked =
    pc.cpuSocketState === 'cpu_placed' || pc.cpuSocketState === 'locked';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'r' && e.key !== 'R') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (labTimedOut || cpuSeatedOrLocked) return;
      e.preventDefault();
      rotateCpu();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cpuSeatedOrLocked, labTimedOut, rotateCpu]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
  );

  const ramSeatedCount = Object.keys(pc.ram).length;
  const ramCommitted = committedRamCount(pc.ramSlots);
  const ramLeft = 2 - ramCommitted;
  const installedCount = installedPcPartsCount(pc);
  const allInstalled = installedCount === TOTAL_PC_PARTS;

  const cpuSubSteps = getCpuSubSteps(pc.cpuSocketState);
  const coolerSubSteps = getCoolerSubSteps(pc.thermalPaste, pc.cooler);
  const ramSubSteps = getRamSubSteps(pc.ramSlots);
  const m2SubSteps = getM2SubSteps(pc.m2State);
  const gpuSubSteps = getGpuSubSteps(pc.gpuState);
  const m2Inserted =
    pc.m2State.status === 'ssd_angled' ||
    pc.m2State.status === 'ssd_flat' ||
    pc.m2State.status === 'secured';
  const gpuInserted =
    pc.gpuState.status === 'placed_unseated' ||
    pc.gpuState.status === 'seated' ||
    pc.gpuState.status === 'bracket_secured';
  const screwComponent = PC_COMPONENTS.find((p) => p.type === 'screw');
  const trayComponents = PC_COMPONENTS.filter((p) => p.type !== 'screw');

  const steps: PcStep[] = [
    { id: 'cpu', label: 'Install CPU', done: pc.cpu },
    { id: 'cooler', label: 'Mount cooler', done: pc.cooler },
    { id: 'ram', label: 'Insert RAM', done: ramSeatedCount >= 2 },
    { id: 'm2', label: 'Install M.2 SSD', done: pc.m2 },
    { id: 'gpu', label: 'Install GPU', done: pc.gpu },
    { id: 'psu', label: 'Connect power', done: pc.psu },
  ];

  const firstUndoneIdx = steps.findIndex((s) => !s.done);

  const handleDragStart = (event: DragStartEvent) => {
    const partId = event.active.data.current?.partId as PcComponentId | undefined;
    if (partId) {
      setDraggingPart(partId);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const partId = event.active.data.current?.partId as PcComponentId | undefined;
    const slotId = event.over?.data.current?.slotId as PcSlotId | undefined;
    setDraggingPart(null);
    if (partId && slotId) {
      placePcPart(slotId, partId);
    }
  };

  const draggingMeta = draggingPart ? getComponentById(draggingPart) ?? null : null;
  const availableXp = calculateTotalXp(completions, LESSON_XP_BY_KEY, labBonusXp, xpSpent);
  const hintUsedForStep = isPcHintUsedForCurrentStep(pc);
  const hasHint = hasNextPcHint(pc);
  const notEnoughXp = availableXp < LAB_HINT_COST_XP;
  const hintDisabled =
    labTimedOut || labSessionMode === 'timed' || allInstalled || hintUsedForStep || notEnoughXp;
  const hintTitle = labTimedOut
    ? 'Time is up'
    : labSessionMode === 'timed'
      ? 'Hints are disabled in Timed mode'
      : allInstalled
        ? 'All parts are already installed'
        : hintUsedForStep
          ? 'Hint already unlocked for this step — complete this step to unlock the next hint'
          : !hasHint || notEnoughXp
            ? `Need ${LAB_HINT_COST_XP} XP to buy a hint (you have ${availableXp} XP)`
            : `Buy next-step hint for ${LAB_HINT_COST_XP} XP`;

  const cpuAligned = isCpuAligned(pc.cpuRotation, 0);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerFirstCollision}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggingPart(null)}
    >
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] max-[1100px]:grid-cols-1 gap-3.5 items-start">
        <section
          aria-label="Build a PC"
          className="relative sb-blueprint-dots border border-line p-3.5"
        >
          <CornerBrackets />
          <div className="flex justify-between items-center gap-3 flex-wrap mb-2">
            <h2 className="m-0 font-head text-[16px] font-bold">Build a PC</h2>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-muted text-[11px]">
                Drag a part onto the board, or select it in the tray and tap a slot.
              </span>
              {isDev && (
                <button
                  type="button"
                  aria-pressed={showDebug}
                  onClick={() => setShowDebug((v) => !v)}
                  className={`min-h-7 px-2 border font-mono text-[10px] font-bold uppercase tracking-[0.05em] cursor-pointer transition-colors ${showDebug
                      ? 'border-cyan bg-you text-ink'
                      : 'border-line bg-panel text-muted hover:text-ink hover:border-ink'
                    }`}
                >
                  Debug {showDebug ? 'ON' : 'OFF'}
                </button>
              )}
            </div>
          </div>

          <BoardView
            board={DEFAULT_MOTHERBOARD}
            pc={pc}
            draggingPartId={draggingPart}
            showDebug={isDev && showDebug}
            disabled={labTimedOut}
            onActivateSlot={(slotId) => placePcPart(slotId)}
            onToggleLever={() => toggleCpuLever()}
            onApplyPaste={(durationMs) => applyThermalPaste(durationMs)}
            onToggleRamClips={(slotId) => toggleRamClips(slotId)}
            onSeatRamStick={(slotId) => seatRamStick(slotId)}
            onRemoveM2Screw={() => removeM2Screw()}
            onPressM2Flat={() => pressM2Flat()}
            onFastenM2Screw={() => fastenM2Screw()}
            onToggleGpuLatch={() => toggleGpuLatch()}
            onSeatGpuCard={() => seatGpuCard()}
          />

          {allInstalled && (
            <div
              role="status"
              className="sb-pop mt-3 px-3.5 py-2 border border-green bg-panel text-green font-mono text-xs font-bold flex items-center justify-between gap-2 flex-wrap"
            >
              <span>
                POST READY · Dual-channel {pc.ram.A2 && pc.ram.B2 ? 'OK (A2/B2)' : 'SINGLE'}
              </span>
              <span>Press Check build to boot</span>
            </div>
          )}
        </section>

        <div className="grid gap-2.5">
          <section aria-label="Build checklist" className="bg-panel border border-line p-3.5">
            <h2 className="m-0 font-head text-[15px] font-bold">Build checklist</h2>
            <ol className="grid grid-cols-2 gap-x-2 gap-y-1.5 mt-2">
              {steps.map((step, idx) => {
                const isCur = idx === firstUndoneIdx;
                const subSteps =
                  step.id === 'cpu'
                    ? cpuSubSteps
                    : step.id === 'cooler'
                      ? coolerSubSteps
                      : step.id === 'ram'
                        ? ramSubSteps
                        : step.id === 'm2'
                          ? m2SubSteps
                          : step.id === 'gpu'
                            ? gpuSubSteps
                            : null;
                return (
                  <li
                    key={step.id}
                    className={`flex flex-col gap-1 font-semibold text-[11px] ${step.done || isCur ? 'text-ink' : 'text-muted'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`grid place-items-center w-5 h-5 border font-bold text-[10px] font-mono flex-none ${step.done
                            ? 'bg-green border-green text-green-ink'
                            : isCur
                              ? 'bg-cyan border-cyan text-cyan-ink'
                              : 'bg-panel2 border-line text-muted'
                          }`}
                      >
                        {step.done ? (
                          <Icon name="check" className="w-3 h-3" strokeWidth={3} />
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <span className="truncate">{step.label}</span>
                    </div>
                    {subSteps && (
                      <ul
                        aria-label={`${step.label} sub-steps`}
                        className="pl-7 grid gap-0.5 text-[10px] font-mono"
                      >
                        {subSteps.map((sub) => (
                          <li
                            key={sub.id}
                            className={`flex items-center gap-1.5 ${sub.done ? 'text-green' : 'text-muted'
                              }`}
                          >
                            <span aria-hidden="true">{sub.done ? '✓' : '○'}</span>
                            <span>{sub.label}</span>
                          </li>
                        ))}
                        {step.id === 'gpu' && pc.gpu && !pc.gpuState.bracketSecured && (
                          <li className="text-muted text-[9.5px]">
                            Bracket secures in Case stage
                          </li>
                        )}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <p
            role="status"
            className="min-h-9 flex items-center m-0 px-3 py-2 bg-panel2 border border-line text-[11.5px] text-ink"
          >
            {pc.message}
          </p>

          {pc.buildWarnings.length > 0 && (
            <div
              role="note"
              aria-label="Build warnings"
              className="px-3 py-2 border border-amber-400/60 bg-amber-500/10 text-[11px] text-ink flex flex-col gap-0.5"
            >
              {pc.buildWarnings.map((warning) => (
                <span key={warning} className="font-semibold">
                  Warning: {warning}
                </span>
              ))}
            </div>
          )}

          {!pc.cpu ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-panel border border-line text-[11px]">
              <span className="font-mono text-muted">
                CPU angle:{' '}
                <strong className={cpuAligned ? 'text-green' : 'text-ink'}>
                  {pc.cpuRotation}° {cpuAligned ? '(aligned)' : '(rotate to 0°)'}
                </strong>
              </span>
              <button
                type="button"
                disabled={labTimedOut || cpuSeatedOrLocked}
                onClick={rotateCpu}
                className="min-h-7 px-2.5 border border-line bg-panel2 text-ink font-bold text-[10.5px] uppercase tracking-[0.05em] cursor-pointer hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Rotate CPU 90° (R)
              </button>
            </div>
          ) : !pc.cooler ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-panel border border-line text-[11px]">
              <span className="font-mono text-muted">
                Thermal paste:{' '}
                <strong className={pc.thermalPaste === 'good' ? 'text-green' : 'text-ink'}>
                  {pc.thermalPaste}
                </strong>
              </span>
              {pc.thermalPaste !== 'none' && (
                <button
                  type="button"
                  disabled={labTimedOut}
                  onClick={() => wipeThermalPaste()}
                  className="min-h-7 px-2.5 border border-line bg-panel2 text-ink font-bold text-[10.5px] uppercase tracking-[0.05em] cursor-pointer hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Wipe paste
                </button>
              )}
            </div>
          ) : null}

          <div role="group" aria-label="Parts tray" className="grid grid-cols-2 gap-1.5">
            {trayComponents.map((part) => {
              let label = part.name;
              let partDisabled = labTimedOut;

              if (part.type === 'cpu') {
                const isInstalledCpu =
                  cpuSeatedOrLocked && pc.installedCpuId === part.id;
                label = isInstalledCpu ? part.installedLabel : part.name;
                partDisabled = labTimedOut || cpuSeatedOrLocked;
              } else if (part.type === 'paste') {
                label = pc.thermalPaste !== 'none' ? part.installedLabel : part.name;
                partDisabled = labTimedOut || pc.cooler;
              } else if (part.type === 'cooler') {
                label = !part.isDecoy && pc.cooler ? part.installedLabel : part.name;
                partDisabled = labTimedOut || pc.cooler;
              } else if (part.type === 'ram') {
                if (part.isDecoy) {
                  label = `${part.name} ${Math.max(0, ramLeft)}x`;
                } else {
                  label = ramLeft > 0 ? `${part.name} ${ramLeft}x` : part.installedLabel;
                }
                partDisabled = labTimedOut || ramLeft <= 0;
              } else if (part.type === 'm2') {
                label = !part.isDecoy && pc.m2 ? part.installedLabel : part.name;
                partDisabled = labTimedOut || m2Inserted;
              } else if (part.type === 'gpu') {
                label = !part.isDecoy && pc.gpu ? part.installedLabel : part.name;
                partDisabled = labTimedOut || gpuInserted;
              } else if (part.type === 'psu') {
                label = pc.psu ? part.installedLabel : part.name;
                partDisabled = labTimedOut || pc.psu;
              }

              return (
                <DraggablePartButton
                  key={part.id}
                  part={part}
                  label={label}
                  selected={pc.selectedPart === part.id}
                  disabled={partDisabled}
                  cpuRotation={part.type === 'cpu' ? pc.cpuRotation : undefined}
                  onSelect={() => selectPcPart(part.id)}
                  onRotateCpu={part.type === 'cpu' ? rotateCpu : undefined}
                />
              );
            })}
          </div>

          <section
            aria-label="Loose screws"
            className="flex items-center justify-between gap-2 flex-wrap px-2.5 py-2 border border-line bg-panel text-[11px]"
          >
            <span className="font-mono font-bold uppercase tracking-[0.05em] text-muted text-[10px]">
              Loose screws
            </span>
            {screwComponent && pc.m2State.screwLocation === 'tray' ? (
              <div className="min-w-[160px]">
                <DraggablePartButton
                  part={screwComponent}
                  label={screwComponent.name}
                  selected={pc.selectedPart === screwComponent.id}
                  disabled={labTimedOut}
                  buttonClassName="min-h-11"
                  onSelect={() => selectPcPart(screwComponent.id)}
                />
              </div>
            ) : (
              <span className="text-[11px] text-muted">No loose screws</span>
            )}
          </section>

          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button
              type="button"
              disabled={hintDisabled}
              onClick={triggerPcHint}
              title={hintTitle}
              className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 border border-line bg-panel text-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors hover:border-ink hover:bg-panel2 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Icon name="bulb" className="w-4 h-4" />
              {hintUsedForStep ? 'Hint used' : `Hint · ${LAB_HINT_COST_XP} XP`}
            </button>
            <button
              type="button"
              disabled={labTimedOut}
              onClick={completePcBuild}
              className="sb-cut inline-flex items-center justify-center gap-2 min-h-10 px-4 border border-cyan bg-cyan text-cyan-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {allInstalled ? 'Check build' : `Check build (${installedCount}/${TOTAL_PC_PARTS})`}
            </button>
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {draggingMeta ? (
          <div className="flex items-center gap-2.5 min-h-11 px-3.5 border-2 border-cyan bg-panel text-ink font-bold text-xs shadow-xl">
            {draggingMeta.type === 'cpu' ? (
              <svg
                width="30"
                height="30"
                viewBox="0 0 36 36"
                onClick={rotateCpu}
                aria-hidden="true"
              >
                <CpuChipSvg
                  id={`overlay-chip-${draggingMeta.id}`}
                  x={3}
                  y={3}
                  size={30}
                  socket={draggingMeta.socket ?? 'AM5'}
                  rotation={pc.cpuRotation}
                />
              </svg>
            ) : (
              <i
                className="w-[18px] h-3 flex-none border border-ink/50"
                style={{ background: draggingMeta.swatch }}
              />
            )}
            <span>
              {draggingMeta.type === 'cpu'
                ? `${draggingMeta.name} · ${pc.cpuRotation}°`
                : draggingMeta.name}
            </span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
