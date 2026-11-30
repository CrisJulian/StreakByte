import { useEffect, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { CpuRotation } from '../../types/streakbyte';
import { CASE_ATX_IMAGE_HREF, CASE_COMPACT_IMAGE_HREF } from './svg/CaseChassisSvg';
import { PSU_300W_IMAGE_HREF, PSU_650W_IMAGE_HREF } from './svg/CasePsuSvg';
import { CPU_AM5_IMAGE_HREF, CPU_LGA1700_IMAGE_HREF, CpuChipSvg } from './svg/CpuChipSvg';
import { COOLER_STANDARD_IMAGE_HREF, COOLER_TALL_IMAGE_HREF } from './svg/CpuCoolerSvg';
import { getGpuTrayArtMeta } from './svg/GpuCardSvg';
import { IO_SHIELD_IMAGE_HREF } from './svg/IoShieldSvg';
import { SCREW_IMAGE_HREF } from './svg/M2ScrewSvg';
import { M2_NVME_IMAGE_HREF } from './svg/M2SsdSvg';
import { MOUNTED_BOARD_IMAGE_HREF } from './svg/MountedBoardSvg';
import { getCablePlugArtHref } from './svg/PowerCablesSvg';
import { RAM_DDR4_FACE_IMAGE_HREF, RAM_DDR5_FACE_IMAGE_HREF } from './svg/RamStickSvg';

export const THERMAL_PASTE_IMAGE_HREF = '/art/pc-lab/thermal-paste.webp';
export const SATA_SSD_IMAGE_HREF = '/art/pc-lab/sata-ssd.webp';

export function resolveTrayIconHref(part: {
  id: string;
  type?: string;
  socket?: string;
  memoryType?: string;
}): string | null {
  if (part.id === 'case_atx_mid') return CASE_ATX_IMAGE_HREF;
  if (part.id === 'case_itx_compact') return CASE_COMPACT_IMAGE_HREF;
  if (part.id.startsWith('cable_')) return getCablePlugArtHref(part.id);
  switch (part.type) {
    case 'cpu':
      return part.socket?.toUpperCase() === 'LGA1700'
        ? CPU_LGA1700_IMAGE_HREF
        : CPU_AM5_IMAGE_HREF;
    case 'ram':
      return part.memoryType?.toUpperCase() === 'DDR4'
        ? RAM_DDR4_FACE_IMAGE_HREF
        : RAM_DDR5_FACE_IMAGE_HREF;
    case 'gpu':
      return getGpuTrayArtMeta(part.id).href;
    case 'paste':
      return THERMAL_PASTE_IMAGE_HREF;
    case 'cooler':
      return part.id === 'cooler_tall_am5' ? COOLER_TALL_IMAGE_HREF : COOLER_STANDARD_IMAGE_HREF;
    case 'm2':
      return part.id === 'ssd_sata' ? SATA_SSD_IMAGE_HREF : M2_NVME_IMAGE_HREF;
    case 'screw':
    case 'case_screw':
      return SCREW_IMAGE_HREF;
    case 'io_shield':
      return IO_SHIELD_IMAGE_HREF;
    case 'board_assembly':
      return MOUNTED_BOARD_IMAGE_HREF;
    case 'psu':
      return part.id === 'psu_300w' ? PSU_300W_IMAGE_HREF : PSU_650W_IMAGE_HREF;
    default:
      return null;
  }
}

export interface TrayItemData {
  id: string;
  name: string;
  swatch: string;
  type?: string;
  socket?: string;
  memoryType?: string;
}

interface DraggablePartButtonProps {
  part: TrayItemData;
  label: string;
  selected: boolean;
  disabled: boolean;
  cpuRotation?: CpuRotation;
  buttonClassName?: string;
  onSelect: () => void;
  onRotateCpu?: () => void;
}

export function DraggablePartButton({
  part,
  label,
  selected,
  disabled,
  cpuRotation,
  buttonClassName,
  onSelect,
  onRotateCpu,
}: DraggablePartButtonProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pc-part-${part.id}`,
    data: { partId: part.id },
    disabled,
  });

  const isCpu = part.type === 'cpu';
  const gpuMeta = part.type === 'gpu' ? getGpuTrayArtMeta(part.id) : null;
  const iconHref = resolveTrayIconHref(part);

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [iconHref]);

  const hasCpuRotateThumb = Boolean(isCpu && onRotateCpu);

  return (
    <div className="flex items-stretch gap-1">
      {hasCpuRotateThumb && onRotateCpu && (
        <button
          type="button"
          disabled={disabled}
          onClick={onRotateCpu}
          aria-label={`Rotate ${part.name} graphic`}
          title={`Rotate ${part.name} 90° (R)`}
          className="flex items-center justify-center w-9 min-h-9 border border-line bg-panel hover:border-ink hover:bg-panel2 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed flex-none"
        >
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <CpuChipSvg
              id={`tray-chip-${part.id}`}
              x={1}
              y={1}
              size={30}
              socket={part.socket ?? 'AM5'}
              rotation={cpuRotation ?? 0}
              showPin1Marker
            />
          </svg>
        </button>
      )}
      <button
        ref={setNodeRef}
        type="button"
        disabled={disabled}
        {...attributes}
        {...listeners}
        aria-pressed={selected}
        onClick={onSelect}
        className={`flex-1 flex items-center gap-2 min-h-9 px-2.5 border font-bold text-[11px] text-left cursor-pointer transition-colors ${isDragging ? 'touch-none opacity-40' : 'touch-pan-y'} select-none [-webkit-touch-callout:none] ${disabled ? 'opacity-45 cursor-not-allowed pointer-events-none' : ''
          } ${selected
            ? 'border-cyan bg-you text-ink'
            : 'border-line bg-panel hover:border-ink hover:bg-panel2'
          } ${buttonClassName ?? ''}`}
      >
        {!hasCpuRotateThumb && (
          iconHref && !imgFailed ? (
            <img
              src={iconHref}
              alt=""
              aria-hidden="true"
              className="h-4 w-auto max-w-[56px] flex-none object-contain"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <i
              className="w-[18px] h-3 flex-none border border-ink/50"
              style={{ background: part.swatch }}
            />
          )
        )}
        <span className="truncate">{label}</span>
        {gpuMeta && (
          <span
            aria-hidden="true"
            className="ml-auto px-1 py-px border border-line bg-panel2 font-mono text-[9px] font-bold uppercase tracking-[0.03em] text-muted flex-none"
          >
            {gpuMeta.tag}
          </span>
        )}
      </button>
    </div>
  );
}
