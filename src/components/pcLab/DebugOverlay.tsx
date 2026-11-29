import type { MotherboardData, MotherboardSlotData } from '../../data/pcLabData';
import type { PcBuildState, RamSlotId } from '../../types/streakbyte';
import type { BoardViewBox } from './boardRegions';

interface DebugOverlayProps {
  board: MotherboardData;
  pc: PcBuildState;
  visible: boolean;
  activeViewBox?: BoardViewBox;
}

const RAM_PILL_INDEX: Partial<Record<RamSlotId, number>> = {
  A1: 0,
  A2: 1,
  B1: 2,
  B2: 3,
};

function getSlotDebugState(slot: MotherboardSlotData, pc: PcBuildState): string {
  switch (slot.slotId) {
    case 'CPU':
      return pc.cpuSocketState;
    case 'COOLER':
      return pc.cooler
        ? `installed (paste: ${pc.thermalPaste})`
        : pc.cpu
          ? `ready (paste: ${pc.thermalPaste})`
          : 'blocked';
    case 'A1':
    case 'A2':
    case 'B1':
    case 'B2': {
      const state = pc.ramSlots[slot.slotId as RamSlotId];
      return state === 'placed_unseated' ? 'placed_unseated (press to seat)' : state;
    }
    case 'M2':
      return `${pc.m2State.status} (screw: ${pc.m2State.screwLocation})`;
    case 'PCIE':
      return pc.gpuState.status === 'placed_unseated'
        ? 'placed_unseated (press to seat)'
        : pc.gpuState.status;
  }
}

export function DebugOverlay({ board, pc, visible, activeViewBox }: DebugOverlayProps) {
  if (!visible) return null;

  const vb: BoardViewBox = activeViewBox ?? {
    x: 0,
    y: 0,
    w: board.viewBox.width,
    h: board.viewBox.height,
  };

  return (
    <g id="pc-debug-overlay" data-testid="pc-debug-overlay" pointerEvents="none">
      {board.slots.map((slot) => {
        const { dropzone, lever, topClip, bottomClip, standoff, connector, latch } =
          slot.hotspots;
        const slotState = getSlotDebugState(slot, pc);
        const labelText = `${slot.id} · ${slotState}`;
        const pillWidth = Math.max(84, labelText.length * 6.2 + 12);
        const ramIdx = RAM_PILL_INDEX[slot.slotId as RamSlotId];
        const rawPillY =
          slot.slotId === 'COOLER'
            ? dropzone.y + 20
            : ramIdx !== undefined
              ? vb.y > dropzone.y
                ? vb.y + 8 + ramIdx * 18
                : dropzone.y + 4 + ramIdx * 18
              : dropzone.y + 4;
        const pillY = Math.min(vb.y + vb.h - 18, Math.max(vb.y + 4, rawPillY));
        const pillX = Math.min(
          Math.max(vb.x + 4, vb.x + vb.w - pillWidth - 4),
          Math.max(vb.x + 4, dropzone.x + 4),
        );
        const intersectsViewBox =
          dropzone.x < vb.x + vb.w &&
          dropzone.x + dropzone.w > vb.x &&
          dropzone.y < vb.y + vb.h &&
          dropzone.y + dropzone.h > vb.y;
        const isUnseatedCue =
          (ramIdx !== undefined && pc.ramSlots[slot.slotId as RamSlotId] === 'placed_unseated') ||
          (slot.slotId === 'PCIE' && pc.gpuState.status === 'placed_unseated');

        return (
          <g key={`debug-${slot.id}`} data-debug-slot={slot.id}>
            <rect
              x={dropzone.x}
              y={dropzone.y}
              width={dropzone.w}
              height={dropzone.h}
              fill="rgba(244, 114, 182, 0.08)"
              stroke="#f472b6"
              strokeWidth="1.5"
              strokeDasharray="4 2"
            />
            {lever && (() => {
              const leverIsUp = pc.cpuSocketState === 'lever_up' || pc.cpuSocketState === 'cpu_placed';
              const activeLeverBox = leverIsUp ? (lever.openHitbox ?? lever) : (lever.closedHitbox ?? lever);
              return (
                <g>
                  <rect
                    x={activeLeverBox.x}
                    y={activeLeverBox.y}
                    width={activeLeverBox.w}
                    height={activeLeverBox.h}
                    fill="rgba(250, 204, 21, 0.14)"
                    stroke="#facc15"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                  <circle
                    cx={lever.pivot.x}
                    cy={lever.pivot.y}
                    r={4}
                    fill="#facc15"
                    stroke="#0b1020"
                    strokeWidth="1"
                  />
                  <path
                    d={`M${lever.pivot.x - 7} ${lever.pivot.y}h14M${lever.pivot.x} ${lever.pivot.y - 7}v14`}
                    stroke="#facc15"
                    strokeWidth="1.2"
                  />
                </g>
              );
            })()}
            {[topClip, bottomClip].map(
              (clip, idx) =>
                clip && (
                  <g key={`clip-${idx}`}>
                    <rect
                      x={clip.x}
                      y={clip.y}
                      width={clip.w}
                      height={clip.h}
                      fill="rgba(56, 189, 248, 0.14)"
                      stroke="#38bdf8"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                    <circle cx={clip.pivot.x} cy={clip.pivot.y} r={2.5} fill="#38bdf8" />
                  </g>
                ),
            )}
            {standoff && (
              <g data-debug-hotspot="m2-standoff">
                <rect
                  x={standoff.x}
                  y={standoff.y}
                  width={standoff.w}
                  height={standoff.h}
                  fill="rgba(250, 204, 21, 0.14)"
                  stroke="#facc15"
                  strokeWidth="1.2"
                  strokeDasharray="3 2"
                />
                <circle cx={standoff.cx} cy={standoff.cy} r={3} fill="#facc15" />
                <path
                  d={`M${standoff.cx - 6} ${standoff.cy}h12M${standoff.cx} ${standoff.cy - 6}v12`}
                  stroke="#facc15"
                  strokeWidth="1.1"
                />
              </g>
            )}
            {connector && (
              <g data-debug-hotspot="m2-connector">
                <rect
                  x={connector.x}
                  y={connector.y}
                  width={connector.w}
                  height={connector.h}
                  fill="rgba(56, 189, 248, 0.14)"
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  strokeDasharray="2 2"
                />
                <circle cx={connector.pivot.x} cy={connector.pivot.y} r={2.5} fill="#38bdf8" />
              </g>
            )}
            {latch && (
              <g data-debug-hotspot="pcie-latch">
                <rect
                  x={latch.x}
                  y={latch.y}
                  width={latch.w}
                  height={latch.h}
                  fill="rgba(56, 189, 248, 0.14)"
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  strokeDasharray="2 2"
                />
                <circle cx={latch.pivot.x} cy={latch.pivot.y} r={2.5} fill="#38bdf8" />
              </g>
            )}
            {intersectsViewBox && (
              <>
                <rect
                  x={pillX}
                  y={pillY}
                  width={pillWidth}
                  height={14}
                  rx={2}
                  fill="rgba(11, 16, 32, 0.92)"
                  stroke={isUnseatedCue ? '#22d3ee' : '#f472b6'}
                  strokeWidth="1"
                />
                <text
                  x={pillX + 5}
                  y={pillY + 10.5}
                  style={{
                    font: '700 9px var(--mono)',
                    fill: isUnseatedCue ? '#67e8f9' : '#fbcfe8',
                    stroke: 'none',
                    textAnchor: 'start',
                  }}
                >
                  {labelText}
                </text>
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}
