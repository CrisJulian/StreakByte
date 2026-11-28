import am5AtxRaw from './motherboards/am5-atx.json';
import pcPartsRaw from './components/pcParts.json';
import type { CpuRotation, PcComponentId, PcPartId, PcSlotId, RamSlotId } from '../types/streakbyte';

export interface HotspotBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LeverHotspot extends HotspotBox {
  pivot: { x: number; y: number };
}

export interface ClipHotspot extends HotspotBox {
  pivot: { x: number; y: number };
}

export interface StandoffHotspot extends HotspotBox {
  cx: number;
  cy: number;
}

export interface ConnectorHotspot extends HotspotBox {
  pivot: { x: number; y: number };
}

export interface LatchHotspot extends HotspotBox {
  pivot: { x: number; y: number };
}

export interface PasteThresholdsMs {
  goodMinMs: number;
  tooMuchMinMs: number;
}

export interface PasteZoneSpec {
  cx: number;
  cy: number;
  radii: {
    too_little: number;
    good: number;
    too_much: number;
  };
}

export interface LabelSpec {
  x: number;
  y: number;
}

export interface StepBadgeSpec {
  cx: number;
  cy: number;
  num: number;
}

export interface MotherboardSlotData {
  id: string;
  slotId: PcSlotId;
  accepts: PcPartId;
  socket?: string;
  memoryType?: string;
  formFactor?: string;
  interface?: string;
  pcieGen?: number;
  lanes?: number;
  requiredRotation?: CpuRotation;
  angledDeg?: number;
  screwHoldMs?: number;
  pressFlatHoldMs?: number;
  seatHoldMs?: number;
  latchOpenDeg?: number;
  label: string;
  installedLabel?: string;
  labelPos?: LabelSpec;
  ariaLabel: string;
  position: { x: number; y: number };
  size: { w: number; h: number };
  badge?: StepBadgeSpec;
  states: string[];
  pasteThresholdsMs?: PasteThresholdsMs;
  pasteZone?: PasteZoneSpec;
  hotspots: {
    dropzone: HotspotBox;
    lever?: LeverHotspot;
    topClip?: ClipHotspot;
    bottomClip?: ClipHotspot;
    standoff?: StandoffHotspot;
    connector?: ConnectorHotspot;
    latch?: LatchHotspot;
  };
}

export interface MotherboardData {
  id: string;
  name: string;
  socket: string;
  basePowerDrawW: number;
  ramDualChannelSlots: RamSlotId[];
  ramSeatHoldMs: number;
  viewBox: { width: number; height: number };
  boardRect: { x: number; y: number; width: number; height: number };
  mountingHoles: { cx: number; cy: number; r: number }[];
  decorations: {
    rearIo: HotspotBox & { label: string; labelPos: LabelSpec };
    vrm: HotspotBox & { label: string; labelPos: LabelSpec };
    chipset: HotspotBox & { label: string; labelPos: LabelSpec };
    cmos: { cx: number; cy: number; r: number; label: string; labelPos: LabelSpec };
    sata: { ports: HotspotBox[]; label: string; labelPos: LabelSpec };
  };
  ramGroup: {
    label: string;
    labelPos: LabelSpec;
    badge: StepBadgeSpec;
  };
  slots: MotherboardSlotData[];
}

export interface PcComponentData {
  id: PcComponentId;
  type: PcPartId | 'paste' | 'screw';
  name: string;
  installedLabel: string;
  swatch: string;
  socket?: string;
  memoryType?: string;
  formFactor?: string;
  interface?: string;
  lengthMm?: number;
  slotWidth?: number;
  pcieGen?: number;
  lanes?: number;
  tdpW?: number;
  wattageW?: number;
  dimensionsMm?: { l: number; w: number; h: number };
  quantity?: number;
  powerDrawW: number;
  requiredConnectors: string[];
  providedConnectors?: string[];
  isDecoy?: boolean;
}

export const DEFAULT_MOTHERBOARD = am5AtxRaw as MotherboardData;
export const PC_COMPONENTS = pcPartsRaw as PcComponentData[];

const COMPONENT_BY_ID = new Map<PcComponentId, PcComponentData>(
  PC_COMPONENTS.map((part) => [part.id, part]),
);

export function getComponentById(id: PcComponentId): PcComponentData | undefined {
  return COMPONENT_BY_ID.get(id);
}

export function getSlotBySlotId(
  board: MotherboardData,
  slotId: PcSlotId,
): MotherboardSlotData | undefined {
  return board.slots.find((slot) => slot.slotId === slotId);
}
