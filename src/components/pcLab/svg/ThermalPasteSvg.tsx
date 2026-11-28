import type { PasteZoneSpec } from '../../../data/pcLabData';
import type { ThermalPasteState } from '../../../types/streakbyte';

interface ThermalPasteSvgProps {
  id?: string;
  pasteZone: PasteZoneSpec;
  state: ThermalPasteState;
  liveRadius?: number;
  previewState?: ThermalPasteState;
  ghost?: boolean;
}

export function ThermalPasteSvg({
  id = 'cpu-thermal-paste',
  pasteZone,
  state,
  liveRadius,
  previewState,
  ghost = false,
}: ThermalPasteSvgProps) {
  const effectiveState = previewState ?? state;
  if (effectiveState === 'none' && liveRadius === undefined && !ghost) {
    return null;
  }

  const radius =
    liveRadius !== undefined
      ? liveRadius
      : ghost
        ? pasteZone.radii.good
        : pasteZone.radii[effectiveState === 'none' ? 'good' : effectiveState];

  const isWarning = effectiveState === 'too_little' || effectiveState === 'too_much';

  return (
    <g id={id} data-paste-state={effectiveState} pointerEvents="none" opacity={ghost ? 0.55 : 1}>
      {isWarning && !ghost && (
        <circle
          cx={pasteZone.cx}
          cy={pasteZone.cy}
          r={radius + 4}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1.5"
          strokeDasharray="3 2"
        />
      )}
      <circle
        className="pcb-paste-dot"
        cx={pasteZone.cx}
        cy={pasteZone.cy}
        r={radius}
        fill="#cbd5e1"
        stroke="#475569"
        strokeWidth="1.5"
      />
      {liveRadius !== undefined && (
        <circle
          cx={pasteZone.cx}
          cy={pasteZone.cy}
          r={pasteZone.radii.good}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
      )}
    </g>
  );
}
