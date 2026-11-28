import type { StandoffHotspot } from '../../../data/pcLabData';
import type { M2SlotState } from '../../../types/streakbyte';

interface M2ScrewSvgProps {
  id?: string;
  standoff: StandoffHotspot;
  m2State: M2SlotState;
  holdProgress?: number;
  disabled?: boolean;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
  onActivate: () => void;
}

export function M2ScrewSvg({
  id = 'm2-standoff-screw',
  standoff,
  m2State,
  holdProgress = 0,
  disabled = false,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onActivate,
}: M2ScrewSvgProps) {
  const { cx, cy } = standoff;
  const screwPresent = m2State.screwLocation === 'standoff';
  const canRemove = m2State.status === 'screw_installed' && screwPresent;
  const canFasten = m2State.status === 'ssd_flat' && screwPresent;
  const isSecured = m2State.status === 'secured';
  const interactive = (canRemove || canFasten) && !disabled;

  const ringR = 12;
  const circumference = 2 * Math.PI * ringR;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, holdProgress)));

  const ariaLabel = canRemove
    ? 'Remove M.2 screw'
    : canFasten
      ? 'Fasten M.2 screw'
      : 'M.2 screw fastened';

  return (
    <g id="m2-standoff-layer">
      {/* Standoff post */}
      <circle
        cx={cx}
        cy={cy}
        r={5}
        fill="#facc15"
        stroke="#0b1020"
        strokeWidth="1.2"
        pointerEvents="none"
      />
      <circle cx={cx} cy={cy} r={2} fill="#0b1020" pointerEvents="none" />

      {screwPresent && (
        <g
          id={id}
          className="pcb-screw"
          data-screw-state={m2State.status}
          role="button"
          tabIndex={interactive ? 0 : -1}
          aria-label={ariaLabel}
          aria-disabled={!interactive}
          style={{ cursor: interactive ? 'pointer' : 'default' }}
          onPointerDown={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            onPointerDown?.();
          }}
          onPointerUp={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            onPointerUp?.();
          }}
          onPointerCancel={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            onPointerCancel?.();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (interactive) {
              onActivate();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              if (interactive) {
                onActivate();
              }
            }
          }}
        >
          <rect
            x={standoff.x}
            y={standoff.y}
            width={standoff.w}
            height={standoff.h}
            fill="transparent"
          />
          <g className={holdProgress > 0 ? 'pcb-screw-spin' : undefined}>
            <circle
              cx={cx}
              cy={cy}
              r={7}
              fill={isSecured ? '#34d399' : '#cbd5e1'}
              stroke="#0b1020"
              strokeWidth="1.5"
            />
            <path
              d={`M${cx - 3.5} ${cy}h7M${cx} ${cy - 3.5}v7`}
              stroke="#0b1020"
              strokeWidth="1.4"
            />
          </g>

          {canFasten && holdProgress <= 0 && (
            <g data-testid="m2-fasten-cue" pointerEvents="none">
              <rect
                x={cx - 38}
                y={cy - 26}
                width={76}
                height={15}
                rx={3}
                fill="#0b1020"
                stroke="#f59e0b"
                strokeWidth="1.2"
              />
              <text
                x={cx}
                y={cy - 15.5}
                style={{
                  font: '700 8.5px var(--mono)',
                  fill: '#fde68a',
                  stroke: 'none',
                  textAnchor: 'middle',
                }}
              >
                Hold to fasten
              </text>
            </g>
          )}

          {holdProgress > 0 && (
            <g pointerEvents="none">
              <circle
                cx={cx}
                cy={cy}
                r={ringR}
                fill="none"
                stroke="#334155"
                strokeWidth="2.5"
              />
              <circle
                cx={cx}
                cy={cy}
                r={ringR}
                fill="none"
                stroke="#22d3ee"
                strokeWidth="2.5"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
              />
            </g>
          )}
        </g>
      )}
    </g>
  );
}
