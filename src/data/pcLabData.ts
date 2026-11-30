import bootConfigRaw from './bootConfig.json';
import cablesRaw from './cables/cables.json';
import casesRaw from './cases/cases.json';
import pcPartsRaw from './components/pcParts.json';
import am5AtxRaw from './motherboards/am5-atx.json';
import type {
  CableHeaderId,
  CableId,
  CaseId,
  CpuRotation,
  DiagnosticLedId,
  PcComponentId,
  PcPartId,
  PcSlotId,
  PsuPortId,
  RamSlotId,
  ThermalPasteState,
} from '../types/streakbyte';

export interface HotspotBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LeverHotspot extends HotspotBox {
  pivot: { x: number; y: number };
  openAngleDeg?: number;
  closedHitbox?: HotspotBox;
  openHitbox?: HotspotBox;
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
    chipBox?: HotspotBox;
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
  formFactor: string;
  socket: string;
  basePowerDrawW: number;
  requiredConnectors?: string[];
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
    power24Pin: HotspotBox & { label: string; labelPos: LabelSpec };
  };
  ramGroup: {
    label: string;
    labelPos: LabelSpec;
    badge: StepBadgeSpec;
  };
  slots: MotherboardSlotData[];
}

export type PcPartCategory =
  | PcPartId
  | 'paste'
  | 'screw'
  | 'io_shield'
  | 'board_assembly'
  | 'case_screw';

export interface PcComponentData {
  id: PcComponentId;
  stage?: 'board' | 'case';
  type: PcPartCategory;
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
  fanCount?: number;
  powerHeaderCount?: number;
  tdpW?: number;
  wattageW?: number;
  dimensionsMm?: { l: number; w: number; h: number };
  quantity?: number;
  powerDrawW: number;
  requiredConnectors: string[];
  providedConnectors?: string[];
  isDecoy?: boolean;
}

export interface CaseScrewPoint {
  id: string;
  cx: number;
  cy: number;
  hit: HotspotBox;
}

export interface PsuPortSpec {
  id: PsuPortId;
  label: string;
  connectorType: string;
  cx: number;
  cy: number;
  hit: HotspotBox;
}

export interface CableHeaderSpec {
  id: CableHeaderId;
  label: string;
  shortLabel: string;
  acceptsConnector: string;
  cx: number;
  cy: number;
  hit: HotspotBox;
  controlPoints: { x: number; y: number }[];
}

export interface DiagnosticLedSpec {
  id: DiagnosticLedId;
  label: string;
  x: number;
  y: number;
}

export interface CaseSpec {
  id: CaseId;
  name: string;
  swatch: string;
  formFactorLabel: string;
  supportedFormFactors: string[];
  maxGpuLengthMm: number;
  maxCoolerHeightMm: number;
  boardScrewCount: number;
  psuScrewCount: number;
  gpuBracketScrewCount: number;
  screwHoldMs: number;
  cableHoldMs: number;
  isDecoy?: boolean;
  viewBox: { width: number; height: number };
  chassisRect: HotspotBox;
  frontPanelRect: HotspotBox;
  psuShroudRect: HotspotBox;
  ioCutout: HotspotBox & {
    dropzone: HotspotBox;
    badge: StepBadgeSpec;
  };
  motherboardBay: HotspotBox & {
    dropzone: HotspotBox;
    badge: StepBadgeSpec;
    boardRect: HotspotBox;
    standoffs: CaseScrewPoint[];
  };
  psuBay: HotspotBox & {
    dropzone: HotspotBox;
    badge: StepBadgeSpec;
    screws: CaseScrewPoint[];
  };
  gpuBracket: HotspotBox & {
    dropzone: HotspotBox;
    badge: StepBadgeSpec;
    gpuBar: HotspotBox;
    screws: CaseScrewPoint[];
  };
  psuPorts: PsuPortSpec[];
  boardHeaders: CableHeaderSpec[];
  diagnosticLeds: DiagnosticLedSpec[];
}

export interface CableSpec {
  id: CableId;
  name: string;
  swatch: string;
  stroke: string;
  connectorType: string;
  pinCount: number;
  psuPort: PsuPortId;
  targetHeader: CableHeaderId | null;
  isAlternateValid?: boolean;
  isDecoy?: boolean;
}

export interface BootConfigData {
  ambientTempC: number;
  baseCpuIdleOffsetC: number;
  tdpTempFactor: number;
  pasteTempBonusC: Record<ThermalPasteState, number>;
  throttleTempC: number;
  healthBaseScore: number;
  healthPenalties: {
    singleChannelRam: number;
    unsecuredM2: number;
    missingIoShield: number;
    pasteTooLittle: number;
    pasteNone: number;
    pasteTooMuch: number;
    halfConnectedCable: number;
  };
  stageDelayMs: number;
}

export const DEFAULT_MOTHERBOARD = am5AtxRaw as MotherboardData;
export const PC_COMPONENTS = pcPartsRaw as PcComponentData[];
export const PC_CASES = casesRaw as CaseSpec[];
export const DEFAULT_CASE = PC_CASES[0];
export const PC_CABLES = cablesRaw as CableSpec[];
export const BOOT_CONFIG = bootConfigRaw as BootConfigData;

const COMPONENT_BY_ID = new Map<PcComponentId, PcComponentData>(
  PC_COMPONENTS.map((part) => [part.id, part]),
);

const CASE_BY_ID = new Map<CaseId, CaseSpec>(
  PC_CASES.map((pcCase) => [pcCase.id, pcCase]),
);

const CABLE_BY_ID = new Map<CableId, CableSpec>(
  PC_CABLES.map((cable) => [cable.id, cable]),
);

export function getComponentById(id: PcComponentId): PcComponentData | undefined {
  return COMPONENT_BY_ID.get(id);
}

export function getCaseById(id: CaseId): CaseSpec | undefined {
  return CASE_BY_ID.get(id);
}

export function getCableById(id: CableId): CableSpec | undefined {
  return CABLE_BY_ID.get(id);
}

export function getSlotBySlotId(
  board: MotherboardData,
  slotId: PcSlotId,
): MotherboardSlotData | undefined {
  return board.slots.find((slot) => slot.slotId === slotId);
}

/** Resolve CPU chip bounding box inside the socket from JSON, centering a 96x96 fallback. */
export function getCpuChipBox(cpuSlot: MotherboardSlotData): HotspotBox {
  if (cpuSlot.hotspots.chipBox) return cpuSlot.hotspots.chipBox;
  const side = Math.min(96, cpuSlot.size.w - 8, cpuSlot.size.h - 8);
  return {
    x: cpuSlot.position.x + Math.round((cpuSlot.size.w - side) / 2),
    y: cpuSlot.position.y + Math.round((cpuSlot.size.h - side) / 2),
    w: side,
    h: side,
  };
}
