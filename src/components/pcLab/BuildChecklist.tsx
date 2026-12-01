import { Icon } from '../Icon';

export interface ChecklistSubStep {
  id: string;
  label: string;
  done: boolean;
}

export interface ChecklistStepItem {
  id: string;
  label: string;
  done: boolean;
  warning?: boolean;
  subSteps?: ChecklistSubStep[] | null;
  subStepsUnlocked?: boolean;
  note?: string | null;
}

interface BuildChecklistProps {
  steps: ChecklistStepItem[];
  firstUndoneIdx: number;
  title?: string;
  ariaLabel?: string;
  availableXp?: number;
  hintCostXp?: number;
  canUnlockSubSteps?: boolean;
  hintsDisabledByMode?: boolean;
  unlockHintTitle?: string;
  onUnlockSubSteps?: () => void;
}

export function BuildChecklist({
  steps,
  firstUndoneIdx,
  title = 'Build checklist',
  ariaLabel = 'Build checklist',
  availableXp,
  hintCostXp,
  canUnlockSubSteps = false,
  hintsDisabledByMode = false,
  unlockHintTitle,
  onUnlockSubSteps,
}: BuildChecklistProps) {
  return (
    <section aria-label={ariaLabel} className="bg-panel border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 font-head text-[15px] font-bold">{title}</h2>
        {availableXp !== undefined && (
          <span
            aria-label={`Available XP: ${availableXp}`}
            className="num px-2 py-0.5 border border-line bg-panel2 font-mono text-[10px] font-bold text-cyan"
          >
            {availableXp} XP
          </span>
        )}
      </div>
      <ol className="grid grid-cols-2 max-[380px]:grid-cols-1 gap-x-2 gap-y-1.5 mt-2">
        {steps.map((step, idx) => {
          const isCur = idx === firstUndoneIdx;
          const hasSubSteps = Boolean(step.subSteps && step.subSteps.length > 0);
          const subStepsUnlocked = step.subStepsUnlocked ?? !onUnlockSubSteps;
          return (
            <li
              key={step.id}
              className={`flex flex-col gap-1 font-semibold text-[11px] ${step.done || isCur ? 'text-ink' : 'text-muted'
                }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`grid place-items-center w-5 h-5 border font-bold text-[10px] font-mono flex-none ${step.done
                      ? step.warning
                        ? 'bg-amber-400 border-amber-400 text-ink'
                        : 'bg-green border-green text-green-ink'
                      : isCur
                        ? 'bg-cyan border-cyan text-cyan-ink'
                        : 'bg-panel2 border-line text-muted'
                    }`}
                >
                  {step.done ? (
                    <Icon name="check" className="w-3 h-3" strokeWidth={3} />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className="truncate">{step.label}</span>
              </div>
              {isCur && hasSubSteps && step.subSteps && (
                subStepsUnlocked ? (
                  <ul
                    aria-label={`${step.label} sub-steps`}
                    className="ml-2.5 pl-4 border-l-2 border-cyan/50 grid gap-0.5 text-[10px] font-mono"
                  >
                    {step.subSteps.map((sub) => (
                      <li
                        key={sub.id}
                        className={`flex items-center gap-1.5 ${sub.done ? 'text-green' : 'text-muted'
                          }`}
                      >
                        <span aria-hidden="true">{sub.done ? '✓' : '○'}</span>
                        <span>{sub.label}</span>
                      </li>
                    ))}
                    {step.note && (
                      <li className="text-muted text-[9.5px]">
                        {step.note}
                      </li>
                    )}
                  </ul>
                ) : hintsDisabledByMode ? (
                  <p className="m-0 pl-7 flex items-center gap-1 text-[10px] font-mono text-muted">
                    <Icon name="lock" className="w-3 h-3 flex-none" />
                    <span>Specific steps locked in Timed mode</span>
                  </p>
                ) : onUnlockSubSteps && hintCostXp !== undefined ? (
                  <button
                    type="button"
                    disabled={!canUnlockSubSteps}
                    title={unlockHintTitle}
                    aria-label={`Unlock ${step.subSteps.length} specific ${step.subSteps.length === 1 ? 'step' : 'steps'} for ${step.label} (${hintCostXp} XP)`}
                    onClick={onUnlockSubSteps}
                    className="ml-7 mt-0.5 self-start inline-flex items-center gap-1 min-h-7 px-2 py-1 border border-line bg-panel2 text-ink font-mono text-[10px] font-bold cursor-pointer transition-colors hover:border-cyan hover:text-cyan disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Icon name="lock" className="w-3 h-3 flex-none" />
                    <span>
                      Unlock {step.subSteps.length} {step.subSteps.length === 1 ? 'step' : 'steps'} ·{' '}
                      {hintCostXp} XP
                    </span>
                  </button>
                ) : null
              )}
              {!isCur && step.done && step.note && (
                <p className="m-0 pl-7 text-muted text-[9.5px] font-mono">
                  {step.note}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
