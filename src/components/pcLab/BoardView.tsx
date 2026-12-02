import { useEffect, useRef, useState } from 'react';
import { getComponentById, type MotherboardData } from '../../data/pcLabData';
import type {
  PcBuildState,
  PcComponentId,
  PcSlotId,
  RamSlotId,
  ThermalPasteState,
} from '../../types/streakbyte';
import { BoardOverlayLayer } from './BoardOverlayLayer';
import { getRegionViewBox, type BoardRegionId, type BoardViewBox } from './boardRegions';
import { CpuSection } from './CpuSection';
import { DebugOverlay } from './DebugOverlay';
import { GpuSection } from './GpuSection';
import { M2Section } from './M2Section';
import { RamSection } from './RamSection';
import { BoardReferenceArtOverlay } from './ReferenceArtOverlay';
import { CPU_AM5_IMAGE_HREF, CPU_LGA1700_IMAGE_HREF } from './svg/CpuChipSvg';
import { LEVER_IMAGE_HREF } from './svg/CpuSocketLeverSvg';
import { SOCKET_FRAME_IMAGE_HREF, SOCKET_LID_IMAGE_HREF } from './svg/CpuSocketPlateClosedSvg';
import { DIMM_CLIP_IMAGE_HREF } from './svg/RamSlotClipsSvg';
import {
  RAM_DDR4_FACE_IMAGE_HREF,
  RAM_DDR5_FACE_IMAGE_HREF,
  RAM_EDGE_STRIP_IMAGE_HREF,
} from './svg/RamStickSvg';

export const BOARD_IMAGE_HREF = '/art/pc-lab/board-base.webp';

interface BoardViewProps {
  board: MotherboardData;
  pc: PcBuildState;
  draggingPartId: PcComponentId | null;
  showDebug: boolean;
  showRefArt?: boolean;
  activeRegion?: BoardRegionId;
  maxZoom?: number;
  hideOverviewLabels?: boolean;
  hideHints?: boolean;
  disabled?: boolean;
  onActivateSlot: (slotId: PcSlotId) => void;
  onToggleLever: () => void;
  onApplyPaste: (durationMs?: number) => void;
  onToggleRamClips: (slotId: RamSlotId) => void;
  onSeatRamStick: (slotId: RamSlotId) => void;
  onRemoveRamStick?: (slotId: RamSlotId) => void;
  onRemoveM2Screw: () => void;
  onPressM2Flat: () => void;
  onFastenM2Screw: () => void;
  onToggleGpuLatch: () => void;
  onSeatGpuCard: () => void;
}

export function BoardView({
  board,
  pc,
  draggingPartId,
  showDebug,
  showRefArt = false,
  activeRegion = 'overview',
  maxZoom,
  hideOverviewLabels = false,
  hideHints = false,
  disabled = false,
  onActivateSlot,
  onToggleLever,
  onApplyPaste,
  onToggleRamClips,
  onSeatRamStick,
  onRemoveRamStick,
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

  const [pasteHold, setPasteHold] = useState<{ radius: number; state: ThermalPasteState } | null>(
    null,
  );
  const [ramHold, setRamHold] = useState<{ slotId: RamSlotId; progress: number } | null>(null);
  const [m2FlatHold, setM2FlatHold] = useState(0);
  const [m2ScrewHold, setM2ScrewHold] = useState(0);
  const [gpuHold, setGpuHold] = useState(0);

  const draggingComponent = draggingPartId ? getComponentById(draggingPartId) ?? null : null;
  const cpuSlot = board.slots.find((s) => s.slotId === 'CPU');
  const coolerSlot = board.slots.find((s) => s.slotId === 'COOLER');
  const ramSlots = board.slots.filter((s) => s.accepts === 'ram');
  const m2Slot = board.slots.find((s) => s.slotId === 'M2');
  const pcieSlot = board.slots.find((s) => s.slotId === 'PCIE');

  const installedCpu = pc.installedCpuId ? getComponentById(pc.installedCpuId) : undefined;
  const installedCpuSocket = installedCpu?.socket ?? board.socket;

  useEffect(() => {
    if (typeof Image === 'undefined') return;
    for (const href of [
      BOARD_IMAGE_HREF,
      LEVER_IMAGE_HREF,
      SOCKET_FRAME_IMAGE_HREF,
      SOCKET_LID_IMAGE_HREF,
      CPU_AM5_IMAGE_HREF,
      CPU_LGA1700_IMAGE_HREF,
      RAM_EDGE_STRIP_IMAGE_HREF,
      RAM_DDR5_FACE_IMAGE_HREF,
      RAM_DDR4_FACE_IMAGE_HREF,
      DIMM_CLIP_IMAGE_HREF,
    ]) {
      const img = new Image();
      img.src = href;
    }
  }, []);

  const targetViewBox: BoardViewBox =
    activeRegion === 'overview'
      ? { x: 0, y: 0, w: board.viewBox.width, h: board.viewBox.height }
      : getRegionViewBox(activeRegion, maxZoom);

  const [animatedViewBox, setAnimatedViewBox] = useState<BoardViewBox>(targetViewBox);
  const viewBoxRef = useRef<BoardViewBox>(targetViewBox);
  viewBoxRef.current = animatedViewBox;

  useEffect(() => {
    const startVb = viewBoxRef.current;
    const targetVb = targetViewBox;
    const same =
      Math.abs(startVb.x - targetVb.x) < 0.05 &&
      Math.abs(startVb.y - targetVb.y) < 0.05 &&
      Math.abs(startVb.w - targetVb.w) < 0.05 &&
      Math.abs(startVb.h - targetVb.h) < 0.05;
    if (same) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || typeof requestAnimationFrame === 'undefined') {
      setAnimatedViewBox(targetVb);
      return;
    }

    const durationMs = 220;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const ease = 1 - (1 - t) ** 3;
      setAnimatedViewBox({
        x: startVb.x + (targetVb.x - startVb.x) * ease,
        y: startVb.y + (targetVb.y - startVb.y) * ease,
        w: startVb.w + (targetVb.w - startVb.w) * ease,
        h: startVb.h + (targetVb.h - startVb.h) * ease,
      });
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetViewBox.x, targetViewBox.y, targetViewBox.w, targetViewBox.h]);

  const isTouchLocked =
    Boolean(draggingPartId) || holdingCpu || holdingRam || holdingM2 || holdingGpu;
  const vbAttr = `${Number(animatedViewBox.x.toFixed(2))} ${Number(animatedViewBox.y.toFixed(2))} ${Number(animatedViewBox.w.toFixed(2))} ${Number(animatedViewBox.h.toFixed(2))}`;

  return (
    <svg
      className={isTouchLocked ? 'pcb pcb-touch-locked' : 'pcb'}
      data-active-region={activeRegion}
      viewBox={vbAttr}
      role="group"
      aria-label="Motherboard with slots for CPU, cooler, RAM, M.2 SSD, graphics card and power"
    >
      {/* Solid board-colored fallback so slow/failed image load never leaves an empty board */}
      <rect
        id="board-base-fallback"
        className="bd"
        x={board.boardRect.x}
        y={board.boardRect.y}
        width={board.boardRect.width}
        height={board.boardRect.height}
        rx={6}
        fill="var(--pc-art-pcb, #14533c)"
        stroke="var(--pc-art-ink, #0b1020)"
        strokeWidth={2}
        pointerEvents="none"
      />
      <image
        id="board-base-image"
        href={BOARD_IMAGE_HREF}
        x={board.boardRect.x}
        y={board.boardRect.y}
        width={board.boardRect.width}
        height={board.boardRect.height}
        preserveAspectRatio="none"
        pointerEvents="none"
      />

      {/* CPU Socket & Cooler Mount */}
      {cpuSlot && coolerSlot && (
        <CpuSection
          cpuSlot={cpuSlot}
          coolerSlot={coolerSlot}
          installedCpuSocket={installedCpuSocket}
          pc={pc}
          draggingComponent={draggingComponent}
          hideHints={hideHints}
          disabled={disabled}
          onActivateSlot={onActivateSlot}
          onToggleLever={onToggleLever}
          onApplyPaste={onApplyPaste}
          onHoldActiveChange={setHoldingCpu}
          onPasteHoldChange={setPasteHold}
        />
      )}

      {/* RAM Slots */}
      <RamSection
        ramSlots={ramSlots}
        ramSeatHoldMs={board.ramSeatHoldMs}
        pc={pc}
        draggingComponent={draggingComponent}
        hideHints={hideHints}
        disabled={disabled}
        onActivateSlot={onActivateSlot}
        onToggleRamClips={onToggleRamClips}
        onSeatRamStick={onSeatRamStick}
        onRemoveRamStick={onRemoveRamStick}
        onHoldActiveChange={setHoldingRam}
        onHoldStateChange={setRamHold}
      />

      {/* M.2 SSD slot */}
      {m2Slot && (
        <M2Section
          m2Slot={m2Slot}
          pc={pc}
          draggingComponent={draggingComponent}
          hideHints={hideHints}
          disabled={disabled}
          onActivateSlot={onActivateSlot}
          onRemoveM2Screw={onRemoveM2Screw}
          onPressM2Flat={onPressM2Flat}
          onFastenM2Screw={onFastenM2Screw}
          onHoldActiveChange={setHoldingM2}
          onFlatHoldChange={setM2FlatHold}
          onScrewHoldChange={setM2ScrewHold}
        />
      )}

      {/* PCIe x16 */}
      {pcieSlot && (
        <GpuSection
          pcieSlot={pcieSlot}
          pc={pc}
          draggingComponent={draggingComponent}
          hideHints={hideHints}
          disabled={disabled}
          onActivateSlot={onActivateSlot}
          onToggleGpuLatch={onToggleGpuLatch}
          onSeatGpuCard={onSeatGpuCard}
          onHoldActiveChange={setHoldingGpu}
          onHoldStateChange={setGpuHold}
        />
      )}

      {/* Separate code-drawn UI overlay layer (labels, cues, badges, rings) */}
      <BoardOverlayLayer
        board={board}
        pc={pc}
        installedCpuSocket={installedCpuSocket}
        activeRegion={activeRegion}
        hideOverviewLabels={hideOverviewLabels}
        pasteHold={pasteHold}
        ramHold={ramHold}
        m2FlatHold={m2FlatHold}
        m2ScrewHold={m2ScrewHold}
        gpuHold={gpuHold}
      />

      <DebugOverlay
        board={board}
        pc={pc}
        visible={showDebug}
        activeViewBox={targetViewBox}
      />
      <BoardReferenceArtOverlay board={board} visible={showRefArt} />
    </svg>
  );
}
