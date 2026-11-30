import { useDroppable } from '@dnd-kit/core';
import { useEffect, useRef, useState } from 'react';
import { PC_CABLES, type CaseSpec } from '../../../data/pcLabData';
import { computeCablePath } from '../../../domain/rules/cablePath';
import type {
  CableHeaderId,
  CableId,
  PcBuildState,
  PsuPortId,
} from '../../../types/streakbyte';

export function getCablePlugArtHref(cableId: string): string {
  switch (cableId) {
    case 'cable_atx_24':
      return '/art/pc-lab/plug-24pin.webp';
    case 'cable_eps_8':
      return '/art/pc-lab/plug-8pin-eps.webp';
    case 'cable_eps_4plus4':
      return '/art/pc-lab/plug-4plus4-eps.webp';
    case 'cable_pcie_8':
      return '/art/pc-lab/plug-8pin-pcie.webp';
    case 'cable_atx12v_4':
      return '/art/pc-lab/plug-4pin-atx12v.webp';
    case 'cable_sata':
      return '/art/pc-lab/plug-sata-power.webp';
    default:
      return '/art/pc-lab/plug-8pin-eps.webp';
  }
}

function defaultPlugHrefForPort(id: PsuPortId | CableHeaderId): string {
  if (id === 'PSU_24PIN' || id === 'HEADER_24PIN') return getCablePlugArtHref('cable_atx_24');
  if (id === 'PSU_EPS' || id === 'HEADER_EPS') return getCablePlugArtHref('cable_eps_8');
  if (id === 'PSU_PCIE' || id === 'HEADER_PCIE') return getCablePlugArtHref('cable_pcie_8');
  return getCablePlugArtHref('cable_sata');
}

interface PowerCablesSvgProps {
  pcCase: CaseSpec;
  pc: PcBuildState;
  draggingPartId: string | null;
  disabled: boolean;
  onActivatePsuPort: (portId: PsuPortId) => void;
  onActivateHeader: (headerId: CableHeaderId) => void;
  onHoldActiveChange?: (active: boolean) => void;
  onHoldStateChange?: (hold: { id: CableHeaderId; progress: number } | null) => void;
}

function DroppablePort({
  id,
  ariaLabel,
  x,
  y,
  w,
  h,
  cx,
  cy,
  hinted,
  plugHref,
  connectedStroke,
  disabled,
  onActivate,
  onHoldStart,
  onHoldEnd,
}: {
  id: PsuPortId | CableHeaderId;
  ariaLabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  hinted: boolean;
  plugHref: string;
  connectedStroke: string | null;
  disabled: boolean;
  onActivate: () => void;
  onHoldStart?: () => void;
  onHoldEnd?: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const { isOver, setNodeRef } = useDroppable({
    id: `case-slot-${id}`,
    data: { slotId: id },
  });

  useEffect(() => {
    setImgFailed(false);
  }, [plugHref]);

  const isVertical = id === 'HEADER_24PIN';

  return (
    <g id={`case-port-group-${id}`}>
      {/* Port/header connector housing art + state outline */}
      {!imgFailed ? (
        <>
          <rect
            x={isVertical ? cx - 9 : cx - 12}
            y={isVertical ? cy - 29 : cy - 8}
            width={isVertical ? 18 : 24}
            height={isVertical ? 58 : 16}
            rx={2}
            fill="var(--pc-art-ink)"
            stroke={isOver || hinted ? 'var(--pc-state-active)' : connectedStroke ?? 'var(--pc-art-case-rim)'}
            strokeWidth={isOver || hinted ? 2 : 1.2}
            pointerEvents="none"
          />
          <image
            data-art={`case-plug-${id}`}
            href={plugHref}
            x={isVertical ? cx - 28 : cx - 11}
            y={isVertical ? cy - 8 : cy - 7}
            width={isVertical ? 56 : 22}
            height={isVertical ? 16 : 14}
            preserveAspectRatio="xMidYMid meet"
            transform={isVertical ? `rotate(90 ${cx} ${cy})` : undefined}
            pointerEvents="none"
            onError={() => setImgFailed(true)}
          />
        </>
      ) : (
        <rect
          x={isVertical ? cx - 8 : cx - 10}
          y={isVertical ? cy - 27 : cy - 7}
          width={isVertical ? 16 : 20}
          height={isVertical ? 54 : 14}
          rx={2}
          fill={connectedStroke ?? (isOver ? '#0e7490' : '#0f172a')}
          stroke={isOver || hinted ? '#22d3ee' : connectedStroke ?? '#94a3b8'}
          strokeWidth={isOver || hinted ? 2 : 1.3}
          pointerEvents="none"
        />
      )}
      {/* Non-rotating 44x44 hitbox */}
      <rect
        ref={(node) => setNodeRef(node as unknown as HTMLElement | null)}
        data-slot={id}
        data-hitbox={id}
        className={`slot ${isOver ? 'over' : ''}`}
        x={x}
        y={y}
        width={w}
        height={h}
        fill="transparent"
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel}
        aria-disabled={disabled}
        style={{ cursor: disabled ? 'default' : 'pointer' }}
        onPointerDown={!disabled ? onHoldStart : undefined}
        onPointerUp={onHoldEnd}
        onPointerCancel={onHoldEnd}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) onActivate();
        }}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            e.stopPropagation();
            onActivate();
          }
        }}
      />
    </g>
  );
}

export function PowerCablesSvg({
  pcCase,
  pc,
  draggingPartId,
  disabled,
  onActivatePsuPort,
  onActivateHeader,
  onHoldActiveChange,
  onHoldStateChange,
}: PowerCablesSvgProps) {
  const [, setHoldHeader] = useState<{ id: CableHeaderId; progress: number } | null>(null);
  const startRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const skipClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const updateHold = (next: { id: CableHeaderId; progress: number } | null) => {
    setHoldHeader(next);
    onHoldStateChange?.(next);
  };

  const cancelHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (startRef.current !== null) {
      onHoldActiveChange?.(false);
    }
    startRef.current = null;
    updateHold(null);
  };

  const pendingCableId =
    pc.selectedPart && pc.selectedPart.startsWith('cable_')
      ? (pc.selectedPart as CableId)
      : PC_CABLES.find((c) => pc.cables[c.id]?.status === 'psu_connected')?.id;

  const startHeaderHold = (headerId: CableHeaderId) => {
    if (disabled || draggingPartId || !pendingCableId) return;
    if (pc.cables[pendingCableId]?.status !== 'psu_connected') return;
    cancelHold();
    const holdMs = pcCase.cableHoldMs ?? 400;
    startRef.current = performance.now();
    onHoldActiveChange?.(true);
    updateHold({ id: headerId, progress: 0.05 });

    const tick = () => {
      if (startRef.current === null) return;
      const elapsed = performance.now() - startRef.current;
      const progress = Math.min(1, elapsed / holdMs);
      if (progress >= 1) {
        cancelHold();
        skipClickRef.current = true;
        onActivateHeader(headerId);
        return;
      }
      updateHold({ id: headerId, progress });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const psuPlaced = pc.caseState.psuStatus !== 'not_placed';
  const boardPlaced = pc.caseState.boardStatus !== 'not_placed';

  return (
    <g id="case-power-cables">
      {/* Auto-routed SVG paths for connected cables */}
      {PC_CABLES.map((spec) => {
        const st = pc.cables[spec.id];
        if (!st || st.status === 'in_tray' || !st.psuPortId) return null;
        const port = pcCase.psuPorts.find((p) => p.id === st.psuPortId);
        if (!port) return null;

        if (st.status === 'psu_connected' || !st.headerId) {
          const danglingEnd = { x: port.cx, y: port.cy - 22 };
          return (
            <path
              key={`cable-path-${spec.id}`}
              data-cable-id={spec.id}
              data-cable-status="psu_connected"
              d={computeCablePath({ x: port.cx, y: port.cy }, danglingEnd)}
              fill="none"
              stroke={spec.stroke}
              strokeWidth={3}
              strokeDasharray="4 3"
              strokeLinecap="round"
              pointerEvents="none"
            />
          );
        }

        const header = pcCase.boardHeaders.find((h) => h.id === st.headerId);
        if (!header) return null;
        const d = computeCablePath(
          { x: port.cx, y: port.cy },
          { x: header.cx, y: header.cy },
          header.controlPoints,
        );
        return (
          <path
            key={`cable-path-${spec.id}`}
            data-cable-id={spec.id}
            data-cable-status="fully_connected"
            d={d}
            fill="none"
            stroke={spec.stroke}
            strokeWidth={3.5}
            strokeLinecap="round"
            pointerEvents="none"
          />
        );
      })}

      {/* PSU modular ports */}
      {psuPlaced &&
        pcCase.psuPorts.map((port) => {
          const occupant = PC_CABLES.find((c) => pc.cables[c.id]?.psuPortId === port.id);
          return (
            <DroppablePort
              key={port.id}
              id={port.id}
              ariaLabel={`PSU ${port.label} port`}
              x={port.hit.x}
              y={port.hit.y}
              w={port.hit.w}
              h={port.hit.h}
              cx={port.cx}
              cy={port.cy}
              hinted={pc.caseHintTargets.includes(port.id)}
              plugHref={occupant ? getCablePlugArtHref(occupant.id) : defaultPlugHrefForPort(port.id)}
              connectedStroke={occupant?.stroke ?? null}
              disabled={disabled}
              onActivate={() => onActivatePsuPort(port.id)}
            />
          );
        })}

      {/* Board & GPU power headers */}
      {boardPlaced &&
        pcCase.boardHeaders.map((header) => {
          const occupant = PC_CABLES.find((c) => pc.cables[c.id]?.headerId === header.id);
          return (
            <DroppablePort
              key={header.id}
              id={header.id}
              ariaLabel={header.label}
              x={header.hit.x}
              y={header.hit.y}
              w={header.hit.w}
              h={header.hit.h}
              cx={header.cx}
              cy={header.cy}
              hinted={pc.caseHintTargets.includes(header.id)}
              plugHref={occupant ? getCablePlugArtHref(occupant.id) : defaultPlugHrefForPort(header.id)}
              connectedStroke={occupant?.stroke ?? null}
              disabled={disabled}
              onHoldStart={() => startHeaderHold(header.id)}
              onHoldEnd={cancelHold}
              onActivate={() => {
                if (skipClickRef.current) {
                  skipClickRef.current = false;
                  return;
                }
                onActivateHeader(header.id);
              }}
            />
          );
        })}
    </g>
  );
}
