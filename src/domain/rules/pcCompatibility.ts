import type { MotherboardSlotData, PcComponentData } from '../../data/pcLabData';

export interface CompatibilityResult {
  compatible: boolean;
  reason?: string;
}

/** Validates hardware compatibility between a PC component and motherboard slot. */
export function checkCompatibility(
  component: PcComponentData,
  slot: MotherboardSlotData,
): CompatibilityResult {
  if (component.type !== slot.accepts) {
    return {
      compatible: false,
      reason: `${component.name} does not fit the ${slot.label} slot.`,
    };
  }

  if (component.type === 'cpu' && slot.socket && component.socket !== slot.socket) {
    return {
      compatible: false,
      reason: `${component.socket ?? 'Unknown'} CPU does not fit an ${slot.socket} socket.`,
    };
  }

  if (component.type === 'cooler' && slot.socket && component.socket !== slot.socket) {
    return {
      compatible: false,
      reason: `${component.socket ?? 'Unknown'} cooler bracket does not fit an ${slot.socket} socket.`,
    };
  }

  if (component.type === 'ram' && slot.memoryType && component.memoryType !== slot.memoryType) {
    return {
      compatible: false,
      reason: `${component.memoryType ?? 'Unknown'} RAM does not fit a ${slot.memoryType} slot.`,
    };
  }

  if (
    component.type === 'm2' &&
    ((slot.formFactor && component.formFactor !== slot.formFactor) ||
      (slot.interface && component.interface !== slot.interface))
  ) {
    const connectorHint =
      component.interface === 'SATA'
        ? 'uses a SATA data and power cable connector'
        : `uses a ${component.formFactor ?? 'different'} (${component.interface ?? 'incompatible'}) connector`;
    return {
      compatible: false,
      reason: `${component.name} ${connectorHint}, not the ${slot.formFactor ?? 'M.2'} ${slot.interface ?? 'NVMe'} slot.`,
    };
  }

  if (component.type === 'gpu' && slot.lanes && component.lanes && component.lanes < slot.lanes) {
    return {
      compatible: false,
      reason: `${component.name} uses a PCIe x${component.lanes} interface and is not a graphics card — install a PCIe x${slot.lanes} graphics card in this slot.`,
    };
  }

  return { compatible: true };
}
