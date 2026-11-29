import { useDroppable } from '@dnd-kit/core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getCaseById, type CaseSpec, type HotspotBox } from '../../data/pcLabData';
import type {
  CableHeaderId,
  CaseSlotId,
  PcBuildState,
  PsuPortId,
} from '../../types/streakbyte';
import { CaseDebugOverlay } from './CaseDebugOverlay';
import { CaseOverlayLayer } from './CaseOverlayLayer';
import { CaseReferenceArtOverlay } from './ReferenceArtOverlay';
import { CaseChassisSvg } from './svg/CaseChassisSvg';
import { CasePsuSvg } from './svg/CasePsuSvg';
import { CaseScrewSvg } from './svg/CaseScrewSvg';
import { DiagnosticLedsSvg } from './svg/DiagnosticLedsSvg';
import { IoShieldSvg } from './svg/IoShieldSvg';
import { MountedBoardSvg } from './svg/MountedBoardSvg';
import { PowerCablesSvg } from './svg/PowerCablesSvg';

interface DroppableCaseZoneProps {
  slotId: CaseSlotId;
  ariaLabel: string;
  box: HotspotBox;
  hinted: boolean;
  hintTick: number;
  onActivate: () => void;
  children?: ReactNode;
}

function DroppableCaseZone({
  slotId,
  ariaLabel,
  box,
  hinted,
  hintTick,
  onActivate,
  children,
}: DroppableCaseZoneProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: `case-slot-${slotId}`,
    data: { slotId },
  });

  return (
    <g
      ref={(node) => setNodeRef(node as unknown as HTMLElement | null)}
      data-slot={slotId}
      className={`slot ${isOver ? 'over' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      }}
    >
      <rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        fill={isOver ? 'rgba(34, 211, 238, 0.14)' : 'transparent'}
        stroke={isOver ? '#22d3ee' : undefined}
        strokeWidth={isOver ? 2 : 0}
      />
      {children}
      {hinted && (
        <rect
          key={`case-hint-${slotId}-${hintTick}`}
          className="hint-ring"
          x={box.x - 3}
          y={box.y - 3}
          width={box.w + 6}
          height={box.h + 6}
          rx={4}
        />
      )}
    </g>
  );
}

interface CaseViewProps {
  pc: PcBuildState;
  draggingPartId: string | null;
  showDebug?: boolean;
  showRefArt?: boolean;
  disabled: boolean;
  onActivateCaseSlot: (slotId: CaseSlotId) => void;
  onPlaceBoardScrew: (screwId: string) => void;
  onFastenBoardScrew: (screwId: string) => void;
  onPlacePsuScrew: (screwId: string) => void;
  onFastenPsuScrew: (screwId: string) => void;
  onPlaceGpuBracketScrew: (screwId: string) => void;
  onFastenGpuBracketScrew: (screwId: string) => void;
  onActivatePsuPort: (portId: PsuPortId) => void;
  onActivateHeader: (headerId: CableHeaderId) => void;
}

export function CaseView({
  pc,
  draggingPartId,
  showDebug = false,
  showRefArt = false,
  disabled,
  onActivateCaseSlot,
  onPlaceBoardScrew,
  onFastenBoardScrew,
  onPlacePsuScrew,
  onFastenPsuScrew,
  onPlaceGpuBracketScrew,
  onFastenGpuBracketScrew,
  onActivatePsuPort,
  onActivateHeader,
}: CaseViewProps) {
  const pcCase: CaseSpec | null = pc.caseState.selectedCaseId
    ? getCaseById(pc.caseState.selectedCaseId) ?? null
    : null;

  const [activeHold, setActiveHold] = useState<{ id: string; progress: number } | null>(null);
  const [holdingCable, setHoldingCable] = useState(false);
  const [activeHeaderHold, setActiveHeaderHold] = useState<{
    id: CableHeaderId;
    progress: number;
  } | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const skipNextClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
    };
  }, []);

  const cancelHold = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    holdStartRef.current = null;
    setActiveHold(null);
  };

  const startHold = (screwId: string, holdMs: number, onComplete: () => void) => {
    if (disabled || draggingPartId) return;
    cancelHold();
    holdStartRef.current = performance.now();
    setActiveHold({ id: screwId, progress: 0.05 });

    const tick = () => {
      if (holdStartRef.current === null) return;
      const elapsed = performance.now() - holdStartRef.current;
      const progress = Math.min(1, elapsed / holdMs);
      if (progress >= 1) {
        cancelHold();
        skipNextClickRef.current = true;
        onComplete();
        return;
      }
      setActiveHold({ id: screwId, progress });
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  const touchLocked = Boolean(draggingPartId || activeHold || holdingCable);
  const viewBoxW = pcCase?.viewBox.width ?? 640;
  const viewBoxH = pcCase?.viewBox.height ?? 630;
  const screwHoldMs = pcCase?.screwHoldMs ?? 500;

  if (!pcCase) {
    return (
      <svg
        className={`pcb ${touchLocked ? 'pcb-touch-locked' : ''}`}
        viewBox={`0 0 ${viewBoxW} ${viewBoxH}`}
        role="group"
        aria-label="PC case assembly bench"
      >
        <rect
          x={8}
          y={8}
          width={viewBoxW - 16}
          height={viewBoxH - 16}
          rx={6}
          fill="var(--pc-art-ink)"
          stroke="var(--pc-art-gunmetal)"
          strokeWidth={1.5}
        />
        <DroppableCaseZone
          slotId="CASE_BAY"
          ariaLabel="PC case bench"
          box={{ x: 28, y: 28, w: viewBoxW - 56, h: viewBoxH - 56 }}
          hinted={pc.caseHintTargets.includes('CASE_BAY')}
          hintTick={pc.hintTick}
          onActivate={() => onActivateCaseSlot('CASE_BAY')}
        >
          <rect
            className="sh"
            x={40}
            y={40}
            width={viewBoxW - 80}
            height={viewBoxH - 80}
            rx={6}
          />
        </DroppableCaseZone>
        <CaseOverlayLayer
          pcCase={null}
          pc={pc}
          activeScrewHold={null}
          activeHeaderHold={null}
        />
        <CaseDebugOverlay pcCase={null} pc={pc} visible={showDebug} />
        <CaseReferenceArtOverlay pcCase={null} visible={showRefArt} />
      </svg>
    );
  }

  const hasClearanceErr = pc.buildErrors.some(
    (err) => err.includes('mm tall') || err.includes('mm long'),
  );
  const hasWattageErr = pc.buildErrors.some((err) => err.includes('power draw'));

  const consumeFasten = (cb: () => void) => {
    if (skipNextClickRef.current) {
      skipNextClickRef.current = false;
      return;
    }
    cb();
  };

  return (
    <svg
      className={`pcb ${touchLocked ? 'pcb-touch-locked' : ''}`}
      viewBox={`0 0 ${viewBoxW} ${viewBoxH}`}
      role="group"
      aria-label="PC case side view with motherboard bay, I/O cutout, PSU bay, and GPU bracket"
    >
      <rect
        x={8}
        y={8}
        width={viewBoxW - 16}
        height={viewBoxH - 16}
        rx={6}
        fill="var(--pc-art-ink)"
        stroke="var(--pc-art-gunmetal)"
        strokeWidth={1.5}
      />
      <CaseChassisSvg pcCase={pcCase} />

      {/* Rear I/O Cutout (Step 7) */}
      <DroppableCaseZone
        slotId="IO_CUTOUT"
        ariaLabel="Rear I/O shield cutout"
        box={pcCase.ioCutout.dropzone}
        hinted={pc.caseHintTargets.includes('IO_CUTOUT')}
        hintTick={pc.hintTick}
        onActivate={() => onActivateCaseSlot('IO_CUTOUT')}
      >
        <IoShieldSvg
          ioCutout={pcCase.ioCutout}
          installed={pc.caseState.ioShieldInstalled}
          skippedWarning={pc.caseState.ioShieldSkippedInSandbox}
        />
      </DroppableCaseZone>

      {/* Motherboard Standoffs Bay & Screws (Step 8) */}
      <DroppableCaseZone
        slotId="BOARD_BAY"
        ariaLabel="Motherboard standoffs bay"
        box={pcCase.motherboardBay.dropzone}
        hinted={pc.caseHintTargets.includes('BOARD_BAY')}
        hintTick={pc.hintTick}
        onActivate={() => onActivateCaseSlot('BOARD_BAY')}
      >
        <MountedBoardSvg
          pcCase={pcCase}
          pc={pc}
          hasClearanceError={hasClearanceErr}
        />
      </DroppableCaseZone>

      {pcCase.motherboardBay.standoffs.slice(0, pcCase.boardScrewCount).map((screw) => {
        const status = pc.caseState.boardScrews[screw.id] ?? 'tray';
        return (
          <CaseScrewSvg
            key={screw.id}
            screw={screw}
            group="board"
            status={status}
            readyToPlace={pc.caseState.boardStatus === 'board_placed'}
            holdProgress={activeHold?.id === screw.id ? activeHold.progress : 0}
            disabled={disabled}
            onPlace={() => onPlaceBoardScrew(screw.id)}
            onFasten={() => consumeFasten(() => onFastenBoardScrew(screw.id))}
            onPointerDown={() =>
              startHold(screw.id, screwHoldMs, () => onFastenBoardScrew(screw.id))
            }
            onPointerUp={cancelHold}
            onPointerCancel={cancelHold}
          />
        );
      })}

      {/* PSU Bay & Screws (Step 9) */}
      <DroppableCaseZone
        slotId="PSU_BAY"
        ariaLabel="PSU mount bay"
        box={pcCase.psuBay.dropzone}
        hinted={pc.caseHintTargets.includes('PSU_BAY')}
        hintTick={pc.hintTick}
        onActivate={() => onActivateCaseSlot('PSU_BAY')}
      >
        <CasePsuSvg
          psuBay={pcCase.psuBay}
          psuStatus={pc.caseState.psuStatus}
          installedPsuId={pc.caseState.installedPsuId}
          hasWattageError={hasWattageErr}
        />
      </DroppableCaseZone>

      {pcCase.psuBay.screws.slice(0, pcCase.psuScrewCount).map((screw) => {
        const status = pc.caseState.psuScrews[screw.id] ?? 'tray';
        return (
          <CaseScrewSvg
            key={screw.id}
            screw={screw}
            group="psu"
            status={status}
            readyToPlace={pc.caseState.psuStatus === 'psu_placed'}
            holdProgress={activeHold?.id === screw.id ? activeHold.progress : 0}
            disabled={disabled}
            onPlace={() => onPlacePsuScrew(screw.id)}
            onFasten={() => consumeFasten(() => onFastenPsuScrew(screw.id))}
            onPointerDown={() =>
              startHold(screw.id, screwHoldMs, () => onFastenPsuScrew(screw.id))
            }
            onPointerUp={cancelHold}
            onPointerCancel={cancelHold}
          />
        );
      })}

      {/* GPU Rear Bracket Screw (Step 10) */}
      <DroppableCaseZone
        slotId="GPU_BRACKET"
        ariaLabel="GPU rear expansion bracket"
        box={pcCase.gpuBracket.dropzone}
        hinted={pc.caseHintTargets.includes('GPU_BRACKET')}
        hintTick={pc.hintTick}
        onActivate={() => onActivateCaseSlot('GPU_BRACKET')}
      >
        <rect
          x={pcCase.gpuBracket.x}
          y={pcCase.gpuBracket.y}
          width={pcCase.gpuBracket.w}
          height={pcCase.gpuBracket.h}
          fill={pc.gpuState.bracketSecured ? 'rgba(52, 211, 153, 0.2)' : 'rgba(34, 211, 238, 0.08)'}
          stroke={pc.gpuState.bracketSecured ? '#34d399' : '#64748b'}
          strokeWidth={1.4}
          strokeDasharray={pc.gpuState.bracketSecured ? undefined : '3 2'}
        />
      </DroppableCaseZone>

      {pcCase.gpuBracket.screws.slice(0, pcCase.gpuBracketScrewCount).map((screw) => {
        const status = pc.caseState.gpuBracketScrew[screw.id] ?? 'tray';
        return (
          <CaseScrewSvg
            key={screw.id}
            screw={screw}
            group="gpu_bracket"
            status={status}
            readyToPlace={pc.caseState.boardStatus === 'board_secured'}
            holdProgress={activeHold?.id === screw.id ? activeHold.progress : 0}
            disabled={disabled}
            onPlace={() => onPlaceGpuBracketScrew(screw.id)}
            onFasten={() => consumeFasten(() => onFastenGpuBracketScrew(screw.id))}
            onPointerDown={() =>
              startHold(screw.id, screwHoldMs, () => onFastenGpuBracketScrew(screw.id))
            }
            onPointerUp={cancelHold}
            onPointerCancel={cancelHold}
          />
        );
      })}

      <DiagnosticLedsSvg leds={pcCase.diagnosticLeds} bootResult={pc.bootResult} />

      <PowerCablesSvg
        pcCase={pcCase}
        pc={pc}
        draggingPartId={draggingPartId}
        disabled={disabled}
        onActivatePsuPort={onActivatePsuPort}
        onActivateHeader={onActivateHeader}
        onHoldActiveChange={setHoldingCable}
        onHoldStateChange={setActiveHeaderHold}
      />

      <CaseOverlayLayer
        pcCase={pcCase}
        pc={pc}
        activeScrewHold={activeHold}
        activeHeaderHold={activeHeaderHold}
      />

      <CaseDebugOverlay pcCase={pcCase} pc={pc} visible={showDebug} />
      <CaseReferenceArtOverlay pcCase={pcCase} visible={showRefArt} />
    </svg>
  );
}
