import { DEFAULT_MOTHERBOARD, type CaseSpec } from '../../data/pcLabData';
import type { CableHeaderId, PcBuildState } from '../../types/streakbyte';
import { StepBadge } from './DroppableSlot';

function OverlayProgressRing({ cx, cy, r, progress }: { cx: number; cy: number; r: number; progress: number }) {
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, progress)));
  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill="none"
      stroke="var(--pc-cue-cyan)"
      strokeWidth={2.5}
      strokeDasharray={circumference}
      strokeDashoffset={dashOffset}
      transform={`rotate(-90 ${cx} ${cy})`}
      pointerEvents="none"
    />
  );
}

interface CaseOverlayLayerProps {
  pcCase: CaseSpec | null;
  pc: PcBuildState;
  activeScrewHold: { id: string; progress: number } | null;
  activeHeaderHold: { id: CableHeaderId; progress: number } | null;
}

export function CaseOverlayLayer({
  pcCase,
  pc,
  activeScrewHold,
  activeHeaderHold,
}: CaseOverlayLayerProps) {
  const viewBoxW = pcCase?.viewBox.width ?? 640;
  const viewBoxH = pcCase?.viewBox.height ?? 630;

  if (!pcCase) {
    return (
      <g id="case-overlay-layer" pointerEvents="none">
        <text className="pcb-overlay-label" x={viewBoxW / 2} y={viewBoxH / 2 - 6}>
          Select or drag an ATX PC Case here
        </text>
        <text className="pcb-overlay-label" x={viewBoxW / 2} y={viewBoxH / 2 + 14}>
          (Your board is {DEFAULT_MOTHERBOARD.formFactor} form factor)
        </text>
        <StepBadge cx={viewBoxW - 44} cy={44} num={6} done={false} />
      </g>
    );
  }

  const { chassisRect, psuShroudRect, ioCutout, motherboardBay, psuBay, gpuBracket } = pcCase;
  const psuLabel =
    pc.caseState.installedPsuId === 'psu_300w'
      ? '300W PSU'
      : pc.caseState.installedPsuId
        ? '650W PSU'
        : null;

  const gpuPresent =
    pc.gpuState.status === 'placed_unseated' ||
    pc.gpuState.status === 'seated' ||
    pc.gpuState.status === 'bracket_secured';

  const screwEntries = [
    ...pcCase.motherboardBay.standoffs.slice(0, pcCase.boardScrewCount).map((s) => ({
      screw: s,
      status: pc.caseState.boardScrews[s.id] ?? 'tray',
      ready: pc.caseState.boardStatus === 'board_placed',
    })),
    ...pcCase.psuBay.screws.slice(0, pcCase.psuScrewCount).map((s) => ({
      screw: s,
      status: pc.caseState.psuScrews[s.id] ?? 'tray',
      ready: pc.caseState.psuStatus === 'psu_placed',
    })),
    ...pcCase.gpuBracket.screws.slice(0, pcCase.gpuBracketScrewCount).map((s) => ({
      screw: s,
      status: pc.caseState.gpuBracketScrew[s.id] ?? 'tray',
      ready: pc.caseState.boardStatus === 'board_secured',
    })),
  ];

  const psuPlaced = pc.caseState.psuStatus !== 'not_placed';
  const boardPlaced = pc.caseState.boardStatus !== 'not_placed';

  return (
    <g id="case-overlay-layer" pointerEvents="none">
      {/* Chassis & PSU shroud labels */}
      <text
        className="pcb-overlay-label"
        x={chassisRect.x + 6}
        y={chassisRect.y - 6}
        style={{ textAnchor: 'start' }}
      >
        {pcCase.name} (side view)
      </text>
      <text
        className="pcb-overlay-label"
        x={psuShroudRect.x + psuShroudRect.w * 0.65}
        y={psuShroudRect.y + 18}
      >
        PSU Shroud
      </text>

      {/* Rear I/O label & badge */}
      <text
        className="pcb-overlay-label"
        x={ioCutout.x + ioCutout.w / 2}
        y={ioCutout.y + ioCutout.h + 14}
      >
        {pc.caseState.ioShieldInstalled ? 'I/O Shield' : 'I/O'}
      </text>
      <StepBadge
        cx={ioCutout.badge.cx}
        cy={ioCutout.badge.cy}
        num={ioCutout.badge.num}
        done={pc.caseState.ioShieldInstalled || pc.caseState.ioShieldSkippedInSandbox}
      />

      {/* Motherboard bay labels & badge */}
      {pc.caseState.boardStatus === 'not_placed' ? (
        <text
          className="pcb-overlay-label"
          x={motherboardBay.x + motherboardBay.w / 2}
          y={motherboardBay.y + motherboardBay.h / 2}
        >
          ATX Motherboard Bay
        </text>
      ) : (
        <>
          {gpuPresent && (
            <text
              className="pcb-overlay-label"
              x={gpuBracket.gpuBar.x + gpuBracket.gpuBar.w / 2}
              y={gpuBracket.gpuBar.y + gpuBracket.gpuBar.h / 2 + 3}
            >
              GPU
            </text>
          )}
          <text
            className="pcb-overlay-label"
            x={motherboardBay.boardRect.x + motherboardBay.boardRect.w / 2}
            y={motherboardBay.boardRect.y - 7}
          >
            Assembled AM5 Board (
            {pc.caseState.boardStatus === 'board_secured' ? 'Secured' : 'Needs screws'})
          </text>
        </>
      )}
      <StepBadge
        cx={motherboardBay.badge.cx}
        cy={motherboardBay.badge.cy}
        num={motherboardBay.badge.num}
        done={pc.caseState.boardStatus === 'board_secured'}
      />

      {/* PSU bay label & badge */}
      <text
        className="pcb-overlay-label"
        x={psuBay.x + psuBay.w / 2}
        y={psuBay.y + psuBay.h / 2 + 3}
      >
        {pc.caseState.psuStatus === 'not_placed' ? 'PSU Bay' : psuLabel ?? 'PSU'}
      </text>
      <StepBadge
        cx={psuBay.badge.cx}
        cy={psuBay.badge.cy}
        num={psuBay.badge.num}
        done={pc.caseState.psuStatus === 'psu_secured'}
      />

      {/* GPU bracket label & badge */}
      <text
        className="pcb-overlay-label"
        x={gpuBracket.x + gpuBracket.w / 2}
        y={gpuBracket.y + gpuBracket.h + 12}
      >
        GPU Bracket
      </text>
      <StepBadge
        cx={gpuBracket.badge.cx}
        cy={gpuBracket.badge.cy}
        num={gpuBracket.badge.num}
        done={pc.gpuState.bracketSecured}
      />

      {/* Case screw cues & hold progress rings */}
      {screwEntries.map(({ screw, status, ready }) => (
        <g key={`screw-overlay-${screw.id}`}>
          {status === 'tray' && ready && (
            <circle
              cx={screw.cx}
              cy={screw.cy}
              r={6}
              fill="none"
              stroke="var(--pc-cue-cyan)"
              strokeWidth={1.4}
              strokeDasharray="2 2"
            />
          )}
          {status === 'placed' && activeScrewHold?.id === screw.id && (
            <OverlayProgressRing
              cx={screw.cx}
              cy={screw.cy}
              r={13}
              progress={activeScrewHold.progress}
            />
          )}
        </g>
      ))}

      {/* Diagnostic LED micro labels */}
      {pcCase.diagnosticLeds.map((led) => {
        const isFault =
          pc.bootResult?.outcome === 'no_post' && pc.bootResult.diagnosticLed === led.id;
        return (
          <text
            key={`led-label-${led.id}`}
            x={led.x}
            y={led.y + 9}
            style={{
              font: '700 6px var(--mono)',
              fill: isFault ? 'var(--pc-led-fault-label)' : 'var(--pc-led-label)',
              stroke: 'none',
              textAnchor: 'middle',
            }}
          >
            {led.label}
          </text>
        );
      })}

      {/* PSU modular port labels & hint rings */}
      {psuPlaced &&
        pcCase.psuPorts.map((port) => {
          const hinted = pc.caseHintTargets.includes(port.id);
          return (
            <g key={`psu-port-overlay-${port.id}`}>
              <text className="pcb-overlay-micro" x={port.cx} y={port.cy + 16}>
                {port.label}
              </text>
              {hinted && (
                <rect
                  key={`cable-hint-${port.id}-${pc.hintTick}`}
                  className="hint-ring"
                  x={port.cx - 13}
                  y={port.cy - 10}
                  width={26}
                  height={20}
                  rx={3}
                />
              )}
            </g>
          );
        })}

      {/* Board & GPU header labels, hint rings, & hold progress rings */}
      {boardPlaced &&
        pcCase.boardHeaders.map((header) => {
          const hinted = pc.caseHintTargets.includes(header.id);
          const holdProgress = activeHeaderHold?.id === header.id ? activeHeaderHold.progress : 0;
          const isVertical = header.id === 'HEADER_24PIN';
          return (
            <g key={`header-overlay-${header.id}`}>
              <text className="pcb-overlay-micro" x={header.cx} y={isVertical ? header.cy + 37 : header.cy + 16}>
                {header.shortLabel}
              </text>
              {hinted && (
                <rect
                  key={`cable-hint-${header.id}-${pc.hintTick}`}
                  className="hint-ring"
                  x={isVertical ? header.cx - 10 : header.cx - 13}
                  y={isVertical ? header.cy - 30 : header.cy - 10}
                  width={isVertical ? 20 : 26}
                  height={isVertical ? 60 : 20}
                  rx={3}
                />
              )}
              {holdProgress > 0 && (
                <OverlayProgressRing cx={header.cx} cy={header.cy} r={13} progress={holdProgress} />
              )}
            </g>
          );
        })}
    </g>
  );
}
