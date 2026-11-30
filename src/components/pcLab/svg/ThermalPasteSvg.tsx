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

  return (
    <g id={id} data-paste-state={effectiveState} pointerEvents="none" opacity={ghost ? 0.55 : 1}>
      <circle
        className="pcb-paste-dot"
        cx={pasteZone.cx}
        cy={pasteZone.cy}
        r={radius}
        fill="#8f8578"
        stroke="#0b1020"
        strokeWidth="1.25"
      />
    </g>
  );
}
