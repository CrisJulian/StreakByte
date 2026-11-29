import type { PcPartId, PcSlotId } from '../../types/streakbyte';

export const PC_SLOT_TO_PART: Record<PcSlotId, PcPartId> = {
  CPU: 'cpu',
  COOLER: 'cooler',
  A1: 'ram',
  A2: 'ram',
  B1: 'ram',
  B2: 'ram',
  M2: 'm2',
  PCIE: 'gpu',
};

export const PC_HINTS: Record<PcPartId, string> = {
  cpu: 'The CPU goes in the large central processor socket next to the VRM.',
  cooler: 'The CPU cooler mounts directly on top of the installed CPU.',
  ram: 'RAM goes in the memory slots, the four tall slots at the top.',
  m2: 'The M.2 SSD goes in the M.2 slot under the CPU.',
  gpu: 'The graphics card goes in the long PCIe x16 slot.',
  psu: 'The power supply installs into the PSU bay inside the PC case.',
};

export const PC_SUCCESS_COPY: Record<PcPartId, string> = {
  cpu: 'CPU seated in the socket. Click the lever to lock it in place.',
  cooler: 'CPU cooler mounted over thermal paste. Next, install dual-channel RAM.',
  ram: 'RAM seated! Clips snapped closed.',
  m2: 'M.2 SSD installed and secured.',
  gpu: 'Graphics card seated in the PCIe x16 slot. Latch snapped closed.',
  psu: 'PSU mounted and secured in the case.',
};

export const DEFAULT_PASTE_THRESHOLDS = { goodMinMs: 350, tooMuchMinMs: 1100 };

/** Total milestones across Board stage (5) + Case stage (7). */
export const TOTAL_PC_STEPS = 12;
export const TOTAL_PC_PARTS = TOTAL_PC_STEPS;
