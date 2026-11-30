import { useEffect, useState } from 'react';
import { BOOT_CONFIG } from '../../data/pcLabData';
import type { BootResult } from '../../types/streakbyte';

interface BootOverlayProps {
  bootResult: BootResult | null;
  bootTick: number;
  disabled: boolean;
  onFix: () => void;
  onRetry: () => void;
  onContinue: () => void;
}

export function BootOverlay({
  bootResult,
  bootTick,
  disabled,
  onFix,
  onRetry,
  onContinue,
}: BootOverlayProps) {
  const [revealedCount, setRevealedCount] = useState(0);

  useEffect(() => {
    if (!bootResult) {
      setRevealedCount(0);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setRevealedCount(bootResult.stages.length);
      return;
    }
    setRevealedCount(1);
    const delay = Math.max(40, BOOT_CONFIG.stageDelayMs);
    const timer = window.setInterval(() => {
      setRevealedCount((c) => {
        if (c >= bootResult.stages.length) {
          window.clearInterval(timer);
          return c;
        }
        return c + 1;
      });
    }, delay);
    return () => window.clearInterval(timer);
  }, [bootResult, bootTick]);

  if (!bootResult) return null;

  const isFailed = bootResult.outcome === 'no_post';
  const visibleStages = bootResult.stages.slice(0, Math.max(1, revealedCount));
  const lastStage = bootResult.stages[bootResult.stages.length - 1];

  return (
    <section
      aria-label="POST & Boot monitor"
      data-boot-outcome={bootResult.outcome}
      className={`mt-3 border p-3.5 font-mono text-[11px] ${
        isFailed
          ? 'border-red/80 bg-[#1a0b12] text-white'
          : bootResult.outcome === 'boot_ok_with_warnings'
            ? 'border-amber-400/80 bg-[#0b1020] text-white'
            : 'border-green bg-[#071912] text-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/15 pb-2 mb-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block w-2.5 h-2.5 rounded-full ${
              isFailed
                ? 'bg-red'
                : bootResult.outcome === 'boot_ok_with_warnings'
                  ? 'bg-amber-400'
                  : 'bg-green'
            }`}
          />
          <strong className="uppercase tracking-[0.06em] text-[11px]">
            {isFailed
              ? `NO POST · Failed at ${lastStage?.label ?? bootResult.failedStage}`
              : bootResult.outcome === 'boot_ok_with_warnings'
                ? 'POST OK (WITH WARNINGS) · StreakByte BIOS'
                : 'POST OK · StreakByte BIOS Booted'}
          </strong>
        </div>
        {isFailed ? (
          <span className="px-2 py-0.5 bg-red/20 border border-red text-[10px] font-bold">
            {bootResult.diagnosticLed
              ? `LED: ${bootResult.diagnosticLed}`
              : 'LED: OFF (NO POWER)'}
          </span>
        ) : (
          <span className="px-2 py-0.5 bg-cyan/20 border border-cyan text-[10px] font-bold">
            Boot Health: {bootResult.healthScore}/100
          </span>
        )}
      </div>

      {/* Staged POST checklist */}
      <ol className="grid gap-1 mb-2.5">
        {visibleStages.map((stage) => {
          const badgeClass =
            stage.status === 'fail'
              ? 'text-red'
              : stage.status === 'warning'
                ? 'text-amber-300'
                : 'text-green';
          const icon = stage.status === 'fail' ? '✕' : stage.status === 'warning' ? '!' : '✓';
          return (
            <li key={stage.id} className="sb-pop flex items-start gap-2 text-[10.5px]">
              <span className={`font-bold ${badgeClass}`} aria-hidden="true">
                {icon}
              </span>
              <span>
                <strong>{stage.label}:</strong> {stage.explanation}
              </span>
            </li>
          );
        })}
      </ol>

      {isFailed ? (
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-white/15">
          <button
            type="button"
            disabled={disabled}
            onClick={onFix}
            className="min-h-8 px-3 border border-cyan bg-cyan text-cyan-ink font-bold text-[10.5px] uppercase tracking-[0.06em] cursor-pointer hover:brightness-110 disabled:opacity-45"
          >
            Fix it
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onRetry}
            className="min-h-8 px-3 border border-white/30 bg-transparent text-white font-bold text-[10.5px] uppercase tracking-[0.06em] cursor-pointer hover:border-white disabled:opacity-45"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="grid gap-2 pt-2 border-t border-white/15">
          <div className="grid grid-cols-2 max-[480px]:grid-cols-1 gap-1.5 text-[10.5px] bg-black/30 p-2.5 border border-white/10">
            <div>
              <span className="text-white/60">CPU &amp; Temp:</span>{' '}
              <strong>{bootResult.summaryLines.cpu}</strong>
            </div>
            <div>
              <span className="text-white/60">Memory:</span>{' '}
              <strong>{bootResult.summaryLines.memory}</strong>
            </div>
            <div>
              <span className="text-white/60">Drive:</span>{' '}
              <strong>{bootResult.summaryLines.storage}</strong>
            </div>
            <div>
              <span className="text-white/60">Graphics:</span>{' '}
              <strong>{bootResult.summaryLines.gpu}</strong>
            </div>
          </div>

          {bootResult.warnings.length > 0 && (
            <ul className="grid gap-0.5 text-amber-300 text-[10.5px]">
              {bootResult.warnings.map((warn) => (
                <li key={warn}>Warning: {warn}</li>
              ))}
            </ul>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={disabled}
              onClick={onContinue}
              className="sb-cut-sm min-h-9 px-4 border border-green bg-green text-green-ink font-bold text-[11px] uppercase tracking-[0.06em] cursor-pointer hover:brightness-110 disabled:opacity-45"
            >
              Continue to summary
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
