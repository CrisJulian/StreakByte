import { PC_CABLES, type CaseSpec } from '../../data/pcLabData';
import type { PcBuildState } from '../../types/streakbyte';

interface CaseDebugOverlayProps {
  pcCase: CaseSpec | null;
  pc: PcBuildState;
  visible: boolean;
}

export function CaseDebugOverlay({ pcCase, pc, visible }: CaseDebugOverlayProps) {
  if (!visible) return null;

  if (!pcCase) {
    return (
      <g id="case-debug-overlay" data-testid="case-debug-overlay" pointerEvents="none">
        <rect
          x={24}
          y={24}
          width={592}
          height={372}
          fill="rgba(34, 211, 238, 0.06)"
          stroke="#22d3ee"
          strokeWidth={1.5}
          strokeDasharray="5 3"
        />
        <rect x={36} y={36} width={170} height={16} rx={2} fill="rgba(11, 16, 32, 0.92)" stroke="#22d3ee" />
        <text
          x={42}
          y={47}
          style={{ font: '700 9px var(--mono)', fill: '#67e8f9', stroke: 'none' }}
        >
          CASE_BAY · await case
        </text>
      </g>
    );
  }

  const zones = [
    {
      id: 'IO_CUTOUT',
      box: pcCase.ioCutout.dropzone,
      label: `IO_CUTOUT · ${pc.caseState.ioShieldInstalled ? 'installed' : pc.caseState.ioShieldSkippedInSandbox ? 'skipped (warn)' : 'empty'}`,
    },
    {
      id: 'BOARD_BAY',
      box: pcCase.motherboardBay.dropzone,
      label: `BOARD_BAY · ${pc.caseState.boardStatus}`,
    },
    {
      id: 'PSU_BAY',
      box: pcCase.psuBay.dropzone,
      label: `PSU_BAY · ${pc.caseState.psuStatus}`,
    },
    {
      id: 'GPU_BRACKET',
      box: pcCase.gpuBracket.dropzone,
      label: `GPU_BRACKET · ${pc.gpuState.bracketSecured ? 'bracket_secured' : 'pending'}`,
    },
  ];

  const allScrews = [
    ...pcCase.motherboardBay.standoffs,
    ...pcCase.psuBay.screws,
    ...pcCase.gpuBracket.screws,
  ];
  const connectedCables = PC_CABLES.filter((c) => pc.cables[c.id]?.status !== 'in_tray');
  const lastBootPill = pc.bootResult
    ? `LAST_BOOT · ${pc.bootResult.outcome}${pc.bootResult.diagnosticLed ? ` (LED: ${pc.bootResult.diagnosticLed})` : ''} · ${pc.bootResult.cpuTempC}°C`
    : 'LAST_BOOT · none';

  return (
    <g id="case-debug-overlay" data-testid="case-debug-overlay" pointerEvents="none">
      {zones.map((z) => {
        const pillW = Math.max(100, z.label.length * 6 + 12);
        return (
          <g key={z.id} data-debug-slot={z.id}>
            <rect
              x={z.box.x}
              y={z.box.y}
              width={z.box.w}
              height={z.box.h}
              fill="rgba(244, 114, 182, 0.08)"
              stroke="#f472b6"
              strokeWidth={1.4}
              strokeDasharray="4 2"
            />
            <rect
              x={z.box.x + 4}
              y={z.box.y + 4}
              width={pillW}
              height={14}
              rx={2}
              fill="rgba(11, 16, 32, 0.92)"
              stroke="#f472b6"
            />
            <text
              x={z.box.x + 9}
              y={z.box.y + 14}
              style={{ font: '700 8.5px var(--mono)', fill: '#fbcfe8', stroke: 'none' }}
            >
              {z.label}
            </text>
          </g>
        );
      })}
      {allScrews.map((s) => (
        <g key={`debug-screw-${s.id}`} data-debug-hotspot={s.id}>
          <rect
            x={s.hit.x}
            y={s.hit.y}
            width={s.hit.w}
            height={s.hit.h}
            fill="rgba(250, 204, 21, 0.12)"
            stroke="#facc15"
            strokeWidth={1}
            strokeDasharray="2 2"
          />
          <circle cx={s.cx} cy={s.cy} r={3} fill="#facc15" />
        </g>
      ))}
      {pcCase.psuPorts.map((port) => (
        <g key={`debug-psu-port-${port.id}`} data-debug-hotspot={port.id}>
          <rect
            x={port.hit.x}
            y={port.hit.y}
            width={port.hit.w}
            height={port.hit.h}
            fill="rgba(56, 189, 248, 0.1)"
            stroke="#38bdf8"
            strokeWidth={1}
            strokeDasharray="2 2"
          />
          <circle cx={port.cx} cy={port.cy} r={2.5} fill="#38bdf8" />
        </g>
      ))}
      {pcCase.boardHeaders.map((header) => (
        <g key={`debug-header-${header.id}`} data-debug-hotspot={header.id}>
          <rect
            x={header.hit.x}
            y={header.hit.y}
            width={header.hit.w}
            height={header.hit.h}
            fill="rgba(168, 85, 247, 0.12)"
            stroke="#c084fc"
            strokeWidth={1}
            strokeDasharray="2 2"
          />
          <circle cx={header.cx} cy={header.cy} r={2.5} fill="#c084fc" />
        </g>
      ))}
      {connectedCables.map((c) => {
        const st = pc.cables[c.id];
        return (
          <g key={`debug-cable-${c.id}`} data-debug-cable={c.id}>
            <title>{`${c.id}: ${st.status} (${st.psuPortId ?? 'none'} -> ${st.headerId ?? 'none'})`}</title>
          </g>
        );
      })}
      <rect
        x={pcCase.viewBox.width - Math.max(150, lastBootPill.length * 5.8 + 14)}
        y={10}
        width={Math.max(150, lastBootPill.length * 5.8 + 14)}
        height={15}
        rx={2}
        fill="rgba(11, 16, 32, 0.92)"
        stroke="#22d3ee"
      />
      <text
        x={pcCase.viewBox.width - Math.max(150, lastBootPill.length * 5.8 + 14) + 6}
        y={20.5}
        style={{ font: '700 8.5px var(--mono)', fill: '#67e8f9', stroke: 'none' }}
      >
        {lastBootPill}
      </text>
    </g>
  );
}
