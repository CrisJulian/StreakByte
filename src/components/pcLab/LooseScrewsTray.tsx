import { DraggablePartButton, type TrayItemData } from './DraggablePartButton';

export interface LooseScrewEntry {
  part: TrayItemData;
  label: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}

interface LooseScrewsTrayProps {
  entries: LooseScrewEntry[];
}

export function LooseScrewsTray({ entries }: LooseScrewsTrayProps) {
  return (
    <section
      aria-label="Loose screws"
      className="flex items-center justify-between gap-2 flex-wrap px-2.5 py-2 border border-line bg-panel text-[11px]"
    >
      <span className="font-mono font-bold uppercase tracking-[0.05em] text-muted text-[10px]">
        Loose screws
      </span>
      {entries.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {entries.map((entry) => (
            <div key={entry.part.id} className="min-w-[160px]">
              <DraggablePartButton
                part={entry.part}
                label={entry.label}
                selected={entry.selected}
                disabled={entry.disabled}
                buttonClassName="min-h-11"
                onSelect={entry.onSelect}
              />
            </div>
          ))}
        </div>
      ) : (
        <span className="text-[11px] text-muted">No loose screws</span>
      )}
    </section>
  );
}
