import { describe, expect, it } from 'vitest';
import { DEFAULT_MOTHERBOARD, getComponentById, getSlotBySlotId } from '../../../data/pcLabData';
import { checkCompatibility } from '../pcCompatibility';

describe('pcCompatibility', () => {
  it('accepts an AM5 CPU in the AM5 CPU socket', () => {
    const am5Cpu = getComponentById('cpu_am5')!;
    const cpuSlot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'CPU')!;
    expect(checkCompatibility(am5Cpu, cpuSlot)).toEqual({ compatible: true });
  });

  it('rejects an LGA1700 decoy CPU in the AM5 socket with a clear socket mismatch reason', () => {
    const lgaCpu = getComponentById('cpu_lga1700')!;
    const cpuSlot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'CPU')!;
    const result = checkCompatibility(lgaCpu, cpuSlot);
    expect(result.compatible).toBe(false);
    expect(result.reason).toContain('LGA1700');
    expect(result.reason).toContain('AM5');
  });

  it('rejects a component placed in a slot for a different part type', () => {
    const gpu = getComponentById('gpu')!;
    const cpuSlot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'CPU')!;
    const result = checkCompatibility(gpu, cpuSlot);
    expect(result.compatible).toBe(false);
    expect(result.reason).toContain('CPU socket');
  });

  it('rejects an LGA1700 cooler bracket on the AM5 cooler mount', () => {
    const lgaCooler = getComponentById('cooler_lga1700')!;
    const coolerSlot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'COOLER')!;
    const result = checkCompatibility(lgaCooler, coolerSlot);
    expect(result.compatible).toBe(false);
    expect(result.reason).toContain('LGA1700');
    expect(result.reason).toContain('AM5');
  });

  it('rejects DDR4 RAM in a DDR5 slot', () => {
    const ddr4 = getComponentById('ram_ddr4')!;
    const ddr5Slot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'A2')!;
    expect(checkCompatibility(ddr4, ddr5Slot)).toEqual({
      compatible: false,
      reason: 'DDR4 RAM does not fit a DDR5 slot.',
    });
  });

  it('accepts an NVMe M.2 2280 SSD and rejects a 2.5" SATA SSD decoy on the M.2 slot', () => {
    const nvme = getComponentById('m2')!;
    const sata = getComponentById('ssd_sata')!;
    const m2Slot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'M2')!;

    expect(checkCompatibility(nvme, m2Slot)).toEqual({ compatible: true });

    const sataResult = checkCompatibility(sata, m2Slot);
    expect(sataResult.compatible).toBe(false);
    expect(sataResult.reason).toContain('SATA');
    expect(sataResult.reason).toContain('M.2 2280');
  });

  it('accepts a PCIe x16 GPU and rejects a PCIe x1 capture card decoy on the x16 slot', () => {
    const gpu = getComponentById('gpu')!;
    const captureCard = getComponentById('gpu_capture_x1')!;
    const pcieSlot = getSlotBySlotId(DEFAULT_MOTHERBOARD, 'PCIE')!;

    expect(checkCompatibility(gpu, pcieSlot)).toEqual({ compatible: true });

    const x1Result = checkCompatibility(captureCard, pcieSlot);
    expect(x1Result.compatible).toBe(false);
    expect(x1Result.reason).toContain('PCIe x1');
  });
});
