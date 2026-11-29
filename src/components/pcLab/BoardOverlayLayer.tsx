import { getCpuChipBox, type MotherboardData } from '../../data/pcLabData';
import type { PcBuildState, RamSlotId, ThermalPasteState } from '../../types/streakbyte';
import type { BoardRegionId } from './boardRegions';
import { StepBadge } from './DroppableSlot';

const RAM_CUE_Y_OFFSETS: Record<RamSlotId, number> = {
  A1: -24,
  A2: -8,
  B1: 8,
  B2: 24,
};

function HoldProgressRing({ cx, cy, r, progress }: { cx: number; cy: number; r: number; progress: number }) {
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, progress)));
  return (
    <g pointerEvents="none">
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="rgba(11, 16, 32, 0.85)"
        stroke="var(--pc-ring-track)"
        strokeWidth="2.5"
      />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="var(--pc-cue-cyan)"
        strokeWidth="2.5"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${cx} ${cy})`}
      />
    </g>
  );
}

interface BoardOverlayLayerProps {
  board: MotherboardData;
  pc: PcBuildState;
  installedCpuSocket: string;
  activeRegion?: BoardRegionId;
  hideOverviewLabels?: boolean;
  pasteHold: { radius: number; state: ThermalPasteState } | null;
  ramHold: { slotId: RamSlotId; progress: number } | null;
  m2FlatHold: number;
  m2ScrewHold: number;
  gpuHold: number;
}

export function BoardOverlayLayer({
  board,
  pc,
  installedCpuSocket,
  activeRegion = 'overview',
  hideOverviewLabels = false,
  pasteHold,
  ramHold,
  m2FlatHold,
  m2ScrewHold,
  gpuHold,
}: BoardOverlayLayerProps) {
  const cpuSlot = board.slots.find((s) => s.slotId === 'CPU');
  const coolerSlot = board.slots.find((s) => s.slotId === 'COOLER');
  const ramSlots = board.slots.filter((s) => s.accepts === 'ram');
  const m2Slot = board.slots.find((s) => s.slotId === 'M2');
  const pcieSlot = board.slots.find((s) => s.slotId === 'PCIE');

  const { rearIo, vrm, chipset, cmos, sata, power24Pin } = board.decorations;
  const ramCount = Object.keys(pc.ram).length;
  const showOverviewLabels = activeRegion === 'overview' && !hideOverviewLabels;
  const showCpuLabels = showOverviewLabels || activeRegion === 'cpu';
  const showRamLabels =
    showOverviewLabels || activeRegion === 'ram_top' || activeRegion === 'ram_bottom';
  const showM2Labels = showOverviewLabels || activeRegion === 'm2';
  const showPcieLabels = showOverviewLabels || activeRegion === 'pcie';

  const effectivePasteState = pasteHold?.state ?? pc.thermalPaste;
  const pasteRadius = pasteHold
    ? pasteHold.radius
    : coolerSlot?.pasteZone?.radii[effectivePasteState === 'none' ? 'good' : effectivePasteState];
  const pasteIsWarning =
    (effectivePasteState === 'too_little' || effectivePasteState === 'too_much') &&
    (pc.thermalPaste !== 'none' || pasteHold !== null);

  const m2IsAngled = pc.m2State.status === 'ssd_angled';
  const m2CanFasten =
    pc.m2State.status === 'ssd_flat' && pc.m2State.screwLocation === 'standoff';
  const gpuIsUnseated = pc.gpuState.status === 'placed_unseated';

  return (
    <g id="board-overlay-layer" pointerEvents="none">
      {/* Static decoration labels (shown in overview when not suppressed on small screens) */}
      {showOverviewLabels && (
        <>
          <text className="pcb-overlay-label" x={rearIo.labelPos.x} y={rearIo.labelPos.y}>
            {rearIo.label}
          </text>
          <text className="pcb-overlay-label" x={vrm.labelPos.x} y={vrm.labelPos.y}>
            {vrm.label}
          </text>
          <text className="pcb-overlay-label" x={chipset.labelPos.x} y={chipset.labelPos.y}>
            {chipset.label}
          </text>
          <text className="pcb-overlay-label" x={cmos.labelPos.x} y={cmos.labelPos.y}>
            {cmos.label}
          </text>
          <text className="pcb-overlay-label" x={sata.labelPos.x} y={sata.labelPos.y}>
            {sata.label}
          </text>
        </>
      )}

      {/* CPU socket silkscreen (kept out of CpuChipSvg artwork) & paste rings */}
      {cpuSlot && (pc.cpuSocketState === 'cpu_placed' || (pc.cpu && !pc.cooler)) && (() => {
        const chipBox = getCpuChipBox(cpuSlot);
        return (
          <text
            x={chipBox.x + chipBox.w / 2}
            y={chipBox.y + chipBox.h / 2 + 5}
            textAnchor="middle"
            style={{
              font: '700 14px var(--mono)',
              fill: 'var(--pc-ink)',
              stroke: 'none',
            }}
          >
            {installedCpuSocket}
          </text>
        );
      })()}

      {pc.cpu && !pc.cooler && coolerSlot?.pasteZone && (
        <>
          {pasteIsWarning && pasteRadius !== undefined && (
            <circle
              cx={coolerSlot.pasteZone.cx}
              cy={coolerSlot.pasteZone.cy}
              r={pasteRadius + 4}
              fill="none"
              stroke="var(--pc-cue-amber)"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
          )}
          {pasteHold && (
            <circle
              cx={coolerSlot.pasteZone.cx}
              cy={coolerSlot.pasteZone.cy}
              r={coolerSlot.pasteZone.radii.good}
              fill="none"
              stroke="var(--pc-cue-cyan)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          )}
        </>
      )}

      {/* CPU / Cooler step badge & label */}
      {cpuSlot && !pc.cpu && (
        <>
          {cpuSlot.badge && (
            <StepBadge cx={cpuSlot.badge.cx} cy={cpuSlot.badge.cy} num={cpuSlot.badge.num} done={false} />
          )}
          {showCpuLabels && cpuSlot.labelPos && (
            <text className="pcb-overlay-label" x={cpuSlot.labelPos.x} y={cpuSlot.labelPos.y}>
              {pc.cpuSocketState === 'cpu_placed' ? 'CPU seated — lock lever' : cpuSlot.label}
            </text>
          )}
        </>
      )}
      {coolerSlot && pc.cpu && !pc.cooler && (
        <>
          {coolerSlot.badge && (
            <StepBadge cx={coolerSlot.badge.cx} cy={coolerSlot.badge.cy} num={coolerSlot.badge.num} done={false} />
          )}
          {showCpuLabels && coolerSlot.labelPos && (
            <text className="pcb-overlay-label" x={coolerSlot.labelPos.x} y={coolerSlot.labelPos.y}>
              {pc.thermalPaste === 'none' ? 'Apply thermal paste' : coolerSlot.label}
            </text>
          )}
        </>
      )}
      {coolerSlot && pc.cooler && (
        <>
          {coolerSlot.badge && (
            <StepBadge cx={coolerSlot.badge.cx} cy={coolerSlot.badge.cy} num={coolerSlot.badge.num} done />
          )}
          {showCpuLabels && coolerSlot.labelPos && (
            <text className="pcb-overlay-label" x={coolerSlot.labelPos.x} y={coolerSlot.labelPos.y}>
              {coolerSlot.installedLabel ?? coolerSlot.label}
            </text>
          )}
        </>
      )}

      {/* RAM labels, cues, hold rings & step badge 3 */}
      {ramSlots.map((slot) => {
        const ramId = slot.slotId as RamSlotId;
        const ramState = pc.ramSlots[ramId];
        const isUnseated = ramState === 'placed_unseated';
        const holdProgress = ramHold?.slotId === ramId ? ramHold.progress : 0;
        const cx = slot.position.x + slot.size.w / 2;
        const cy = slot.position.y + slot.size.h / 2;
        const cueY = cy + RAM_CUE_Y_OFFSETS[ramId] - 4;
        const ramLabelY =
          activeRegion === 'ram_top' ? slot.position.y + 18 : slot.labelPos?.y;

        return (
          <g key={`ram-overlay-${ramId}`}>
            {showRamLabels && slot.labelPos && ramLabelY !== undefined && (
              <text className="pcb-overlay-label pcb-overlay-label-sm" x={slot.labelPos.x} y={ramLabelY}>
                {slot.label}
              </text>
            )}
            {isUnseated && holdProgress <= 0 && (
              <g data-testid={`ram-press-cue-${ramId}`}>
                <rect
                  x={cx - 38}
                  y={cueY - 8}
                  width={76}
                  height={16}
                  rx={3}
                  fill="var(--pc-cue-bg)"
                  stroke="var(--pc-cue-cyan)"
                  strokeWidth="1.2"
                />
                <text
                  x={cx}
                  y={cueY + 3.5}
                  style={{
                    font: '700 8.5px var(--mono)',
                    fill: 'var(--pc-cue-cyan)',
                    stroke: 'none',
                    textAnchor: 'middle',
                  }}
                >
                  Press to seat
                </text>
              </g>
            )}
            {isUnseated && holdProgress > 0 && (
              <HoldProgressRing cx={cx} cy={cy - 4} r={11} progress={holdProgress} />
            )}
          </g>
        );
      })}
      {(showOverviewLabels || activeRegion === 'ram_bottom') && (
        <text className="pcb-overlay-label" x={board.ramGroup.labelPos.x} y={board.ramGroup.labelPos.y}>
          {board.ramGroup.label}
        </text>
      )}
      <StepBadge
        cx={board.ramGroup.badge.cx}
        cy={board.ramGroup.badge.cy}
        num={board.ramGroup.badge.num}
        done={ramCount >= 2}
      />

      {/* Passive 24-pin power header label */}
      {showOverviewLabels && (
        <text className="pcb-overlay-label" x={power24Pin.labelPos.x} y={power24Pin.labelPos.y}>
          {power24Pin.label}
        </text>
      )}

      {/* M.2 badge, label, cue pills & hold rings */}
      {m2Slot && (
        <>
          {m2Slot.badge && (
            <StepBadge cx={m2Slot.badge.cx} cy={m2Slot.badge.cy} num={m2Slot.badge.num} done={pc.m2} />
          )}
          {showM2Labels && m2Slot.labelPos && (
            <text className="pcb-overlay-label" x={m2Slot.labelPos.x} y={m2Slot.labelPos.y}>
              {m2Slot.label}
            </text>
          )}
          {m2IsAngled && m2FlatHold <= 0 && (
            <g data-testid="m2-press-cue">
              <rect
                x={m2Slot.position.x + m2Slot.size.w / 2 - 34}
                y={m2Slot.position.y + m2Slot.size.h / 2 - 24}
                width={68}
                height={16}
                rx={3}
                fill="var(--pc-cue-bg)"
                stroke="var(--pc-cue-cyan)"
                strokeWidth="1.2"
              />
              <text
                x={m2Slot.position.x + m2Slot.size.w / 2}
                y={m2Slot.position.y + m2Slot.size.h / 2 - 12.5}
                style={{
                  font: '700 8.5px var(--mono)',
                  fill: 'var(--pc-cue-cyan)',
                  stroke: 'none',
                  textAnchor: 'middle',
                }}
              >
                Press flat
              </text>
            </g>
          )}
          {m2IsAngled && m2FlatHold > 0 && (
            <HoldProgressRing
              cx={m2Slot.position.x + m2Slot.size.w / 2}
              cy={m2Slot.position.y + m2Slot.size.h / 2}
              r={11}
              progress={m2FlatHold}
            />
          )}
          {m2Slot.hotspots.standoff && m2CanFasten && m2ScrewHold <= 0 && (
            <g data-testid="m2-fasten-cue">
              <rect
                x={m2Slot.hotspots.standoff.cx - 38}
                y={m2Slot.hotspots.standoff.cy - 26}
                width={76}
                height={15}
                rx={3}
                fill="var(--pc-cue-bg)"
                stroke="var(--pc-cue-amber)"
                strokeWidth="1.2"
              />
              <text
                x={m2Slot.hotspots.standoff.cx}
                y={m2Slot.hotspots.standoff.cy - 15.5}
                style={{
                  font: '700 8.5px var(--mono)',
                  fill: 'var(--pc-cue-amber-text)',
                  stroke: 'none',
                  textAnchor: 'middle',
                }}
              >
                Hold to fasten
              </text>
            </g>
          )}
          {m2Slot.hotspots.standoff && m2ScrewHold > 0 && (
            <HoldProgressRing
              cx={m2Slot.hotspots.standoff.cx}
              cy={m2Slot.hotspots.standoff.cy}
              r={12}
              progress={m2ScrewHold}
            />
          )}
        </>
      )}

      {/* GPU badge, label, cue pill & hold ring */}
      {pcieSlot && (
        <>
          {pcieSlot.badge && (
            <StepBadge cx={pcieSlot.badge.cx} cy={pcieSlot.badge.cy} num={pcieSlot.badge.num} done={pc.gpu} />
          )}
          {showPcieLabels && pcieSlot.labelPos && (
            <text className="pcb-overlay-label" x={pcieSlot.labelPos.x} y={pcieSlot.labelPos.y}>
              {pcieSlot.label}
            </text>
          )}
          {gpuIsUnseated && gpuHold <= 0 && (
            <g data-testid="gpu-press-cue">
              <rect
                x={pcieSlot.position.x + pcieSlot.size.w / 2 - 38}
                y={pcieSlot.position.y + pcieSlot.size.h / 2 - 30}
                width={76}
                height={16}
                rx={3}
                fill="var(--pc-cue-bg)"
                stroke="var(--pc-cue-cyan)"
                strokeWidth="1.2"
              />
              <text
                x={pcieSlot.position.x + pcieSlot.size.w / 2}
                y={pcieSlot.position.y + pcieSlot.size.h / 2 - 18.5}
                style={{
                  font: '700 8.5px var(--mono)',
                  fill: 'var(--pc-cue-cyan)',
                  stroke: 'none',
                  textAnchor: 'middle',
                }}
              >
                Press to seat
              </text>
            </g>
          )}
          {gpuIsUnseated && gpuHold > 0 && (
            <HoldProgressRing
              cx={pcieSlot.position.x + pcieSlot.size.w / 2}
              cy={pcieSlot.position.y + pcieSlot.size.h / 2 - 5}
              r={12}
              progress={gpuHold}
            />
          )}
        </>
      )}
    </g>
  );
}
