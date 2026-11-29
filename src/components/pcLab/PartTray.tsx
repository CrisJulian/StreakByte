import type { CpuRotation } from '../../types/streakbyte';
import { DraggablePartButton, type TrayItemData } from './DraggablePartButton';

export interface RenderedTrayItem {
  item: TrayItemData;
  label: string;
  selected: boolean;
  disabled: boolean;
  cpuRotation?: CpuRotation;
  onSelect: () => void;
  onRotateCpu?: () => void;
}

interface PartTrayProps {
  ariaLabel?: string;
  items: RenderedTrayItem[];
}

export function PartTray({ ariaLabel = 'Parts tray', items }: PartTrayProps) {
  return (
    <div role="group" aria-label={ariaLabel} className="grid grid-cols-2 max-[380px]:grid-cols-1 gap-1.5">
      {items.map(({ item, label, selected, disabled, cpuRotation, onSelect, onRotateCpu }) => (
        <DraggablePartButton
          key={item.id}
          part={item}
          label={label}
          selected={selected}
          disabled={disabled}
          cpuRotation={cpuRotation}
          onSelect={onSelect}
          onRotateCpu={onRotateCpu}
        />
      ))}
    </div>
  );
}
