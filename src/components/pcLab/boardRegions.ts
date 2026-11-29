import type { PcPartCategory } from '../../data/pcLabData';

export type BoardRegionId = 'overview' | 'cpu' | 'ram_top' | 'ram_bottom' | 'm2' | 'pcie';

export interface BoardViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BoardRegionSpec {
  id: BoardRegionId;
  label: string;
  viewBox: BoardViewBox;
}

export const MOBILE_ZOOM_MEDIA_QUERY = '(max-width: 480px)';
export const TABLET_ZOOM_MEDIA_QUERY = '(min-width: 481px) and (max-width: 768px)';
export const TABLET_MAX_ZOOM = 1.2;

export const BOARD_REGIONS: readonly BoardRegionSpec[] = [
  {
    id: 'overview',
    label: 'Overview',
    viewBox: { x: 0, y: 0, w: 640, h: 630 },
  },
  {
    id: 'cpu',
    label: 'CPU',
    viewBox: { x: 174, y: 32, w: 300, h: 295 },
  },
  {
    id: 'ram_top',
    label: 'RAM top',
    viewBox: { x: 392, y: 0, w: 210, h: 207 },
  },
  {
    id: 'ram_bottom',
    label: 'RAM bottom',
    viewBox: { x: 392, y: 264, w: 210, h: 207 },
  },
  {
    id: 'm2',
    label: 'M.2',
    viewBox: { x: 96, y: 210, w: 324, h: 319 },
  },
  {
    id: 'pcie',
    label: 'PCIe',
    viewBox: { x: 122, y: 314, w: 280, h: 276 },
  },
];

export const BOARD_REGION_MAP: Record<BoardRegionId, BoardRegionSpec> = Object.fromEntries(
  BOARD_REGIONS.map((region) => [region.id, region]),
) as Record<BoardRegionId, BoardRegionSpec>;

/** Returns the region viewBox, optionally capped to a maximum zoom factor (used for tablets). */
export function getRegionViewBox(regionId: BoardRegionId, maxZoom?: number): BoardViewBox {
  const base = BOARD_REGION_MAP.overview.viewBox;
  const region = BOARD_REGION_MAP[regionId].viewBox;
  if (regionId === 'overview' || !maxZoom) {
    return region;
  }

  const minW = Math.ceil(base.w / maxZoom);
  const minH = Math.ceil(base.h / maxZoom);
  if (region.w >= minW && region.h >= minH) {
    return region;
  }

  const cx = region.x + region.w / 2;
  const cy = region.y + region.h / 2;
  const x = Math.round(Math.min(Math.max(0, cx - minW / 2), base.w - minW));
  const y = Math.round(Math.min(Math.max(0, cy - minH / 2), base.h - minH));
  return { x, y, w: minW, h: minH };
}

export function getRegionForPart(
  partType: PcPartCategory | undefined,
  currentRegion: BoardRegionId,
): BoardRegionId | null {
  switch (partType) {
    case 'cpu':
    case 'paste':
    case 'cooler':
      return 'cpu';
    case 'ram':
      return currentRegion === 'ram_bottom' ? 'ram_bottom' : 'ram_top';
    case 'm2':
    case 'screw':
      return 'm2';
    case 'gpu':
      return 'pcie';
    default:
      return null;
  }
}
