import type { DiagnosticLedSpec } from '../../../data/pcLabData';
import type { BootResult } from '../../../types/streakbyte';

interface DiagnosticLedsSvgProps {
  leds: DiagnosticLedSpec[];
  bootResult: BootResult | null;
}

export function DiagnosticLedsSvg({ leds, bootResult }: DiagnosticLedsSvgProps) {
  return (
    <g id="case-diagnostic-leds" pointerEvents="none">
      {leds.map((led) => {
        const isFault =
          bootResult?.outcome === 'no_post' && bootResult.diagnosticLed === led.id;
        const isPassed =
          bootResult?.outcome === 'boot_ok' ||
          bootResult?.outcome === 'boot_ok_with_warnings';

        const fill = isFault ? '#ef4444' : isPassed ? '#34d399' : '#1e293b';

        return (
          <g
            key={led.id}
            data-led-id={led.id}
            data-led-state={isFault ? 'fault' : isPassed ? 'ok' : 'off'}
          >
            <circle
              cx={led.x}
              cy={led.y}
              r={3.5}
              fill={fill}
              stroke="#0b1020"
              strokeWidth={1}
              className={isFault ? 'sb-led-fault' : undefined}
            />
          </g>
        );
      })}
    </g>
  );
}
