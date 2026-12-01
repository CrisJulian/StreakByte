import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MOTHERBOARD, PC_CASES, getCpuChipBox, type HotspotBox } from '../../../data/pcLabData';
import { useStreakByteStore } from '../../../store/useStreakByteStore';
import { PcBuildLab } from '../../../views/labs/PcBuildLab';
import { CPU_AM5_IMAGE_HREF, CPU_LGA1700_IMAGE_HREF, CpuChipSvg } from '../svg/CpuChipSvg';
import {
  COOLER_STANDARD_IMAGE_HREF,
  COOLER_TALL_IMAGE_HREF,
  CpuCoolerSvg,
} from '../svg/CpuCoolerSvg';
import { getGpuTrayArtMeta } from '../svg/GpuCardSvg';
import { SCREW_IMAGE_HREF, STANDOFF_IMAGE_HREF } from '../svg/M2ScrewSvg';
import { M2_NVME_IMAGE_HREF } from '../svg/M2SsdSvg';
import { SATA_SSD_IMAGE_HREF, THERMAL_PASTE_IMAGE_HREF } from '../DraggablePartButton';
import { getLeverArtLayout } from '../svg/CpuSocketLeverSvg';
import { SOCKET_FRAME_IMAGE_HREF, SOCKET_LID_IMAGE_HREF } from '../svg/CpuSocketPlateClosedSvg';
import { DIMM_CLIP_IMAGE_HREF, getRamClipArtLayout } from '../svg/RamSlotClipsSvg';
import {
  RAM_DDR4_FACE_IMAGE_HREF,
  RAM_DDR5_FACE_IMAGE_HREF,
  RAM_EDGE_STRIP_IMAGE_HREF,
} from '../svg/RamStickSvg';

function rectsOverlap(a: HotspotBox, b: HotspotBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function rotateRectAabb(
  rect: HotspotBox,
  pivot: { x: number; y: number },
  angleDeg: number,
): HotspotBox {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h },
  ].map((p) => {
    const dx = p.x - pivot.x;
    const dy = p.y - pivot.y;
    return {
      x: pivot.x + dx * cos - dy * sin,
      y: pivot.y + dx * sin + dy * cos,
    };
  });
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function hitboxCoverageRatio(artAabb: HotspotBox, hitbox: HotspotBox): number {
  const ix0 = Math.max(artAabb.x, hitbox.x);
  const iy0 = Math.max(artAabb.y, hitbox.y);
  const ix1 = Math.min(artAabb.x + artAabb.w, hitbox.x + hitbox.w);
  const iy1 = Math.min(artAabb.y + artAabb.h, hitbox.y + hitbox.h);
  if (ix1 <= ix0 || iy1 <= iy0) return 0;
  const interArea = (ix1 - ix0) * (iy1 - iy0);
  const artArea = artAabb.w * artAabb.h;
  return artArea > 0 ? interArea / artArea : 0;
}

function getRectSnapshot(el: Element) {
  return {
    x: Number(el.getAttribute('x')),
    y: Number(el.getAttribute('y')),
    width: Number(el.getAttribute('width')),
    height: Number(el.getAttribute('height')),
  };
}

function assertNoTransformOnElementOrAncestors(el: Element) {
  let cur: Element | null = el;
  while (cur && cur.tagName.toLowerCase() !== 'svg') {
    const styleTransform = (cur as HTMLElement).style?.transform ?? '';
    const attrTransform = cur.getAttribute('transform') ?? '';
    expect(styleTransform).toBe('');
    expect(attrTransform).toBe('');
    cur = cur.parentElement;
  }
}

describe('Art-readiness hitboxes, palette vars, clean SVG art, and Ref Art mode', () => {
  beforeEach(() => {
    localStorage.clear();
    useStreakByteStore.getState().resetAll();
    useStreakByteStore.getState().navigate('lesson/pc');
  });

  it('keeps rotating hitboxes stationary, >= 44x44, and detached from rotated groups on state changes', async () => {
    const user = userEvent.setup();
    const { container } = render(<PcBuildLab />);

    // Select Sandbox before starting so we can transition early to Case stage too
    await user.click(screen.getByRole('button', { name: 'sandbox' }));

    // CPU lever: state-aware 44x92 hitboxes stay non-rotating when rotating lever 0deg -> 180deg
    const leverSpec = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'CPU')!.hotspots.lever!;
    const leverHitbox = container.querySelector('[data-hitbox="cpu-socket-lever"]')!;
    const leverClosedSnapshot = getRectSnapshot(leverHitbox);
    expect(leverClosedSnapshot).toEqual({
      x: leverSpec.closedHitbox!.x,
      y: leverSpec.closedHitbox!.y,
      width: leverSpec.closedHitbox!.w,
      height: leverSpec.closedHitbox!.h,
    });
    expect(leverClosedSnapshot.width).toBeGreaterThanOrEqual(44);
    expect(leverClosedSnapshot.height).toBeGreaterThanOrEqual(44);
    assertNoTransformOnElementOrAncestors(leverHitbox);

    await user.click(screen.getByRole('button', { name: 'Lift CPU socket lever' }));
    expect(document.getElementById('cpu-socket-lever')!.getAttribute('data-angle')).toBe('180');
    const leverOpenSnapshot = getRectSnapshot(leverHitbox);
    expect(leverOpenSnapshot).toEqual({
      x: leverSpec.openHitbox!.x,
      y: leverSpec.openHitbox!.y,
      width: leverSpec.openHitbox!.w,
      height: leverSpec.openHitbox!.h,
    });
    expect(leverOpenSnapshot.width).toBeGreaterThanOrEqual(44);
    expect(leverOpenSnapshot.height).toBeGreaterThanOrEqual(44);
    assertNoTransformOnElementOrAncestors(leverHitbox);

    // RAM clips (A2 top & bottom): 22x44 hitboxes stay fixed when opening clips 0deg -> +/-38deg
    const topClipHit = container.querySelector('[data-hitbox="ram-clip-top-A2"]')!;
    const botClipHit = container.querySelector('[data-hitbox="ram-clip-bottom-A2"]')!;
    const topInitial = getRectSnapshot(topClipHit);
    const botInitial = getRectSnapshot(botClipHit);
    expect(topInitial.width).toBe(22);
    expect(topInitial.height).toBe(44);
    expect(botInitial.width).toBe(22);
    expect(botInitial.height).toBe(44);
    assertNoTransformOnElementOrAncestors(topClipHit);
    assertNoTransformOnElementOrAncestors(botClipHit);

    await user.click(screen.getByRole('button', { name: 'Open RAM slot A2 clips' }));
    expect(getRectSnapshot(topClipHit)).toEqual(topInitial);
    expect(getRectSnapshot(botClipHit)).toEqual(botInitial);

    // PCIe latch: 44x44 hitbox stays fixed when rotating 0deg -> 42deg
    const latchHit = container.querySelector('[data-hitbox="pcie-x16-latch"]')!;
    const latchInitial = getRectSnapshot(latchHit);
    expect(latchInitial.width).toBeGreaterThanOrEqual(44);
    expect(latchInitial.height).toBeGreaterThanOrEqual(44);
    assertNoTransformOnElementOrAncestors(latchHit);

    await user.click(screen.getByRole('button', { name: 'Open PCIe latch' }));
    expect(document.getElementById('pcie-x16-latch')!.getAttribute('data-angle')).toBe('42');
    expect(getRectSnapshot(latchHit)).toEqual(latchInitial);

    // M.2 standoff screw: 44x44 hitbox detached from screw spin group
    const m2ScrewHit = container.querySelector('[data-hitbox="m2-standoff-screw"]')!;
    const m2Rect = getRectSnapshot(m2ScrewHit);
    expect(m2Rect.width).toBeGreaterThanOrEqual(44);
    expect(m2Rect.height).toBeGreaterThanOrEqual(44);
    assertNoTransformOnElementOrAncestors(m2ScrewHit);

    // Case stage screws: enter Sandbox early, fit case + board, fasten mb_screw_1 (0deg -> 180deg), verify hitbox stability
    await user.click(screen.getByRole('button', { name: 'Enter case stage early' }));
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    await user.click(within(tray).getByRole('button', { name: 'ATX Mid-Tower Case' }));
    await user.click(screen.getByRole('button', { name: 'PC case bench' }));
    await user.click(within(tray).getByRole('button', { name: 'Assembled AM5 board' }));
    await user.click(screen.getByRole('button', { name: 'Motherboard standoffs bay' }));

    const boardScrewHit = container.querySelector('[data-hitbox="case-screw-mb_screw_1"]')!;
    const screwInitial = getRectSnapshot(boardScrewHit);
    expect(screwInitial.width).toBeGreaterThanOrEqual(44);
    expect(screwInitial.height).toBeGreaterThanOrEqual(44);
    assertNoTransformOnElementOrAncestors(boardScrewHit);

    const looseTray = screen.getByLabelText('Loose screws');
    await user.click(within(looseTray).getByRole('button', { name: /Motherboard screw/i }));
    await user.click(screen.getByRole('button', { name: 'Motherboard standoffs bay' }));
    await user.click(screen.getByRole('button', { name: 'Fasten motherboard screw mb_screw_1' }));

    expect(document.getElementById('case-screw-mb_screw_1')!.style.transform).toBe('rotate(180deg)');
    expect(getRectSnapshot(boardScrewHit)).toEqual(screwInitial);
  });

  it('toggles dev-only Reference Art overlay in both Board & Case stages and keeps SVG art free of <text> and hex colors in CpuChipSvg/CpuCoolerSvg', async () => {
    const user = userEvent.setup();

    // Pure CSS variable check on CpuChipSvg & CpuCoolerSvg
    const { container: pureArt } = render(
      <svg>
        <CpuChipSvg x={0} y={0} size={100} socket="AM5" rotation={0} />
        <CpuChipSvg x={100} y={0} size={100} socket="LGA1700" rotation={0} />
        <CpuCoolerSvg x={200} y={0} w={150} h={134} />
      </svg>,
    );
    expect(pureArt.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(pureArt.querySelectorAll('text')).toHaveLength(0);

    // Ref Art toggle on Board & Case stages (start in Sandbox so we can enter Case stage early)
    render(<PcBuildLab />);
    await user.click(screen.getByRole('button', { name: 'sandbox' }));
    expect(screen.queryByTestId('pc-ref-art-overlay')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Ref Art OFF/i }));
    expect(screen.getByTestId('pc-ref-art-overlay')).toBeInTheDocument();

    // Place board parts and verify art components contain zero <text> nodes
    await user.click(screen.getByRole('button', { name: 'Open RAM slot A2 clips' }));
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick/i }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));
    expect(document.getElementById('ram-stick-a2')!.querySelectorAll('text')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Open PCIe latch' }));
    await user.click(within(tray).getByRole('button', { name: 'Graphics card' }));
    await user.click(screen.getByRole('button', { name: 'PCIe x16 graphics card slot' }));
    expect(document.getElementById('gpu-card-installed')!.querySelectorAll('text')).toHaveLength(0);

    // Enter Sandbox case stage -> Ref Art switches to case-ref-art-overlay
    await user.click(screen.getByRole('button', { name: 'Enter case stage early' }));
    expect(screen.getByTestId('case-ref-art-overlay')).toBeInTheDocument();

    const caseTray = screen.getByRole('group', { name: 'Parts tray' });
    await user.click(within(caseTray).getByRole('button', { name: 'ATX Mid-Tower Case' }));
    await user.click(screen.getByRole('button', { name: 'PC case bench' }));

    for (const id of [
      'case-chassis',
      'case-io-cutout-empty',
      'case-board-standoffs-empty',
      'case-psu-empty',
      'case-diagnostic-leds',
    ]) {
      expect(document.getElementById(id)!.querySelectorAll('text')).toHaveLength(0);
    }
  });

  it('guarantees zero overlap across interactive hitboxes and dropzones on Board and both Cases, and omits PSU from Board tray', () => {
    // 1. Board tray has no PSU component and am5-atx has no PWR interactive slot
    render(<PcBuildLab />);
    const boardTray = screen.getByRole('group', { name: 'Parts tray' });
    expect(within(boardTray).queryByRole('button', { name: /PSU/i })).not.toBeInTheDocument();
    expect(DEFAULT_MOTHERBOARD.slots.some((s) => (s.slotId as string) === 'PWR')).toBe(false);

    // 2. Board interactive hitboxes do not overlap one another (including both closed & open lever states),
    //    and Board dropzones do not overlap one another
    const boardHitboxes: Array<{ id: string; box: HotspotBox; group?: string }> = [];
    const boardDropzones: Array<{ id: string; box: HotspotBox }> = [];
    for (const slot of DEFAULT_MOTHERBOARD.slots) {
      if (slot.slotId !== 'COOLER') {
        boardDropzones.push({ id: `slot:${slot.slotId}`, box: slot.hotspots.dropzone });
      }
      if (slot.hotspots.lever) {
        const lever = slot.hotspots.lever;
        boardHitboxes.push({
          id: `${slot.slotId}.lever.closed`,
          box: lever.closedHitbox ?? lever,
          group: 'CPU.lever',
        });
        if (lever.openHitbox) {
          boardHitboxes.push({
            id: `${slot.slotId}.lever.open`,
            box: lever.openHitbox,
            group: 'CPU.lever',
          });
        }
      }
      if (slot.hotspots.topClip) boardHitboxes.push({ id: `${slot.slotId}.topClip`, box: slot.hotspots.topClip });
      if (slot.hotspots.bottomClip) boardHitboxes.push({ id: `${slot.slotId}.bottomClip`, box: slot.hotspots.bottomClip });
      if (slot.hotspots.standoff) boardHitboxes.push({ id: `${slot.slotId}.standoff`, box: slot.hotspots.standoff });
      if (slot.hotspots.latch) boardHitboxes.push({ id: `${slot.slotId}.latch`, box: slot.hotspots.latch });
    }

    for (let i = 0; i < boardHitboxes.length; i += 1) {
      for (let j = i + 1; j < boardHitboxes.length; j += 1) {
        if (boardHitboxes[i].group && boardHitboxes[i].group === boardHitboxes[j].group) {
          continue;
        }
        expect(
          rectsOverlap(boardHitboxes[i].box, boardHitboxes[j].box),
          `Board hitbox overlap: ${boardHitboxes[i].id} <-> ${boardHitboxes[j].id}`,
        ).toBe(false);
      }
    }
    for (let i = 0; i < boardDropzones.length; i += 1) {
      for (let j = i + 1; j < boardDropzones.length; j += 1) {
        expect(
          rectsOverlap(boardDropzones[i].box, boardDropzones[j].box),
          `Board dropzone overlap: ${boardDropzones[i].id} <-> ${boardDropzones[j].id}`,
        ).toBe(false);
      }
    }

    // 3. Both Case specs have zero overlapping interactive hitboxes and zero overlapping dropzones
    for (const pcCase of PC_CASES) {
      const caseHitboxes: Array<{ id: string; box: HotspotBox }> = [
        ...pcCase.motherboardBay.standoffs.map((s) => ({ id: s.id, box: s.hit })),
        ...pcCase.psuBay.screws.map((s) => ({ id: s.id, box: s.hit })),
        ...pcCase.gpuBracket.screws.map((s) => ({ id: s.id, box: s.hit })),
        ...pcCase.psuPorts.map((p) => ({ id: p.id, box: p.hit })),
        ...pcCase.boardHeaders.map((h) => ({ id: h.id, box: h.hit })),
      ];
      const caseZones: Array<{ id: string; box: HotspotBox }> = [
        { id: 'IO_CUTOUT', box: pcCase.ioCutout.dropzone },
        { id: 'BOARD_BAY', box: pcCase.motherboardBay.dropzone },
        { id: 'PSU_BAY', box: pcCase.psuBay.dropzone },
        { id: 'GPU_BRACKET', box: pcCase.gpuBracket.dropzone },
      ];

      for (let i = 0; i < caseHitboxes.length; i += 1) {
        for (let j = i + 1; j < caseHitboxes.length; j += 1) {
          expect(
            rectsOverlap(caseHitboxes[i].box, caseHitboxes[j].box),
            `${pcCase.id} hitbox overlap: ${caseHitboxes[i].id} <-> ${caseHitboxes[j].id}`,
          ).toBe(false);
        }
      }
      for (let i = 0; i < caseZones.length; i += 1) {
        for (let j = i + 1; j < caseZones.length; j += 1) {
          expect(
            rectsOverlap(caseZones[i].box, caseZones[j].box),
            `${pcCase.id} zone overlap: ${caseZones[i].id} <-> ${caseZones[j].id}`,
          ).toBe(false);
        }
      }
    }
  });

  it('covers at least 60% of visible art bbox across all rotation states for CPU lever, RAM clips, PCIe latch, and case screws', () => {
    const MIN_COVERAGE = 0.6;

    // 1. CPU lever (0deg closed & 180deg open) + clearance check against A1 and M.2
    const cpuSlot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'CPU')!;
    const dimmA1 = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'A1')!;
    const m2Slot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'M2')!;
    const lever = cpuSlot.hotspots.lever!;
    const leverLayout = getLeverArtLayout(lever);
    const leverClosedArt: HotspotBox = {
      x: leverLayout.imgX,
      y: leverLayout.imgY,
      w: leverLayout.imgW,
      h: leverLayout.imgH,
    };
    const leverPivot = { x: leverLayout.originX, y: leverLayout.originY };
    const closedAabb = rotateRectAabb(leverClosedArt, leverPivot, 0);
    const openAabb = rotateRectAabb(leverClosedArt, leverPivot, lever.openAngleDeg ?? 180);

    expect(hitboxCoverageRatio(closedAabb, lever.closedHitbox ?? lever)).toBeGreaterThanOrEqual(
      MIN_COVERAGE,
    );
    expect(hitboxCoverageRatio(openAabb, lever.openHitbox ?? lever)).toBeGreaterThanOrEqual(
      MIN_COVERAGE,
    );
    // Open lever clears board top, stays left of DIMM A1 (and A1 top clip), and stays well above M.2
    expect(openAabb.y).toBeGreaterThanOrEqual(DEFAULT_MOTHERBOARD.boardRect.y);
    expect(openAabb.x + openAabb.w).toBeLessThan(dimmA1.position.x);
    expect(openAabb.x + openAabb.w).toBeLessThan(dimmA1.hotspots.topClip!.x);
    expect(openAabb.y + openAabb.h).toBeLessThan(m2Slot.position.y);
    // Closed lever hinge seats into socket rim while clearing CPU chip cavity, DIMM A1 on right, and M.2 below
    const chipBox = getCpuChipBox(cpuSlot);
    expect(closedAabb.x).toBeGreaterThan(chipBox.x + chipBox.w);
    expect(closedAabb.x + closedAabb.w).toBeLessThan(dimmA1.position.x);
    expect(closedAabb.y + closedAabb.h).toBeLessThan(m2Slot.position.y);

    // 2. RAM clips (A1..B2 top & bottom, 0deg and +/-38deg) + zero neighbor/stick sweep collision at 24-unit pitch
    const ramSlots = DEFAULT_MOTHERBOARD.slots.filter((s) => s.accepts === 'ram');
    for (let idx = 0; idx < ramSlots.length; idx += 1) {
      const slot = ramSlots[idx];
      const top = slot.hotspots.topClip!;
      const bottom = slot.hotspots.bottomClip!;
      const topArt = getRamClipArtLayout(top, 'top');
      const bottomArt = getRamClipArtLayout(bottom, 'bottom');

      const top0 = rotateRectAabb(topArt, top.pivot, 0);
      const topOpen = rotateRectAabb(topArt, top.pivot, -38);
      const bot0 = rotateRectAabb(bottomArt, bottom.pivot, 0);
      const botOpen = rotateRectAabb(bottomArt, bottom.pivot, 38);

      expect(
        hitboxCoverageRatio(top0, top),
        `${slot.slotId}.topClip @ 0deg`,
      ).toBeGreaterThanOrEqual(MIN_COVERAGE);
      expect(
        hitboxCoverageRatio(topOpen, top),
        `${slot.slotId}.topClip @ -38deg`,
      ).toBeGreaterThanOrEqual(MIN_COVERAGE);
      expect(
        hitboxCoverageRatio(bot0, bottom),
        `${slot.slotId}.bottomClip @ 0deg`,
      ).toBeGreaterThanOrEqual(MIN_COVERAGE);
      expect(
        hitboxCoverageRatio(botOpen, bottom),
        `${slot.slotId}.bottomClip @ +38deg`,
      ).toBeGreaterThanOrEqual(MIN_COVERAGE);

      const nextSlot = ramSlots[idx + 1];
      if (nextSlot) {
        const nextTop = nextSlot.hotspots.topClip!;
        const nextTopOpen = rotateRectAabb(getRamClipArtLayout(nextTop, 'top'), nextTop.pivot, -38);
        const nextTopClosed = rotateRectAabb(getRamClipArtLayout(nextTop, 'top'), nextTop.pivot, 0);
        expect(rectsOverlap(top0, nextTopClosed), `${slot.slotId}->${nextSlot.slotId} top closed`).toBe(false);
        expect(rectsOverlap(topOpen, nextTopOpen), `${slot.slotId}->${nextSlot.slotId} top open`).toBe(false);
        expect(topOpen.x + topOpen.w, `${slot.slotId} top open clears ${nextSlot.slotId} stick`).toBeLessThan(
          nextSlot.position.x,
        );
      }
    }

    // 3. PCIe latch (0deg and latchOpenDeg)
    const pcieSlot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'PCIE')!;
    const latch = pcieSlot.hotspots.latch!;
    const latchArt: HotspotBox = {
      x: latch.pivot.x - 2.7,
      y: latch.pivot.y - 6.7,
      w: 17.4,
      h: 13.4,
    };
    expect(
      hitboxCoverageRatio(rotateRectAabb(latchArt, latch.pivot, 0), latch),
    ).toBeGreaterThanOrEqual(MIN_COVERAGE);
    expect(
      hitboxCoverageRatio(
        rotateRectAabb(latchArt, latch.pivot, pcieSlot.latchOpenDeg ?? 42),
        latch,
      ),
    ).toBeGreaterThanOrEqual(MIN_COVERAGE);

    // 4. Case screws (both cases, board/psu/gpu_bracket, 0deg and 180deg)
    for (const pcCase of PC_CASES) {
      const screws = [
        ...pcCase.motherboardBay.standoffs,
        ...pcCase.psuBay.screws,
        ...pcCase.gpuBracket.screws,
      ];
      for (const screw of screws) {
        const screwArt: HotspotBox = {
          x: screw.cx - 6.7,
          y: screw.cy - 6.7,
          w: 13.4,
          h: 13.4,
        };
        const pivot = { x: screw.cx, y: screw.cy };
        expect(
          hitboxCoverageRatio(rotateRectAabb(screwArt, pivot, 0), screw.hit),
          `${pcCase.id}.${screw.id} @ 0deg`,
        ).toBeGreaterThanOrEqual(MIN_COVERAGE);
        expect(
          hitboxCoverageRatio(rotateRectAabb(screwArt, pivot, 180), screw.hit),
          `${pcCase.id}.${screw.id} @ 180deg`,
        ).toBeGreaterThanOrEqual(MIN_COVERAGE);
      }
    }
  });

  it.fails(
    'flags M.2 SSD angled (28deg) failing 60% overlap against its non-rotating JSON dropzone (unfixed pending approval)',
    () => {
      const m2Slot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'M2')!;
      const stickArt: HotspotBox = {
        x: m2Slot.position.x + 12,
        y: m2Slot.position.y + 2,
        w: m2Slot.size.w - 18,
        h: m2Slot.size.h - 4,
      };
      const angledAabb = rotateRectAabb(
        stickArt,
        m2Slot.hotspots.connector!.pivot,
        m2Slot.angledDeg ?? 28,
      );
      expect(hitboxCoverageRatio(angledAabb, m2Slot.hotspots.dropzone)).toBeGreaterThanOrEqual(0.6);
    },
  );

  it('renders a solid board fallback behind board-base image and preloads board/lever WebPs', () => {
    const preloadedSrcs: string[] = [];
    const OriginalImage = window.Image;
    class MockImage {
      private _src = '';
      set src(val: string) {
        this._src = val;
        preloadedSrcs.push(val);
      }
      get src() {
        return this._src;
      }
    }
    vi.stubGlobal('Image', MockImage);
    try {
      render(<PcBuildLab />);
      const fallback = document.getElementById('board-base-fallback')!;
      const imageEl = document.getElementById('board-base-image')!;
      expect(fallback).toBeInTheDocument();
      expect(imageEl).toBeInTheDocument();
      expect(Number(fallback.getAttribute('x'))).toBe(DEFAULT_MOTHERBOARD.boardRect.x);
      expect(Number(fallback.getAttribute('y'))).toBe(DEFAULT_MOTHERBOARD.boardRect.y);
      expect(Number(fallback.getAttribute('width'))).toBe(DEFAULT_MOTHERBOARD.boardRect.width);
      expect(Number(fallback.getAttribute('height'))).toBe(DEFAULT_MOTHERBOARD.boardRect.height);
      expect(fallback.getAttribute('fill')).toBeTruthy();
      expect(
        fallback.compareDocumentPosition(imageEl) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(preloadedSrcs).toContain('/art/pc-lab/board-base.webp');
      expect(preloadedSrcs).toContain('/art/pc-lab/socket-lever.webp');
      expect(preloadedSrcs).toContain(SOCKET_FRAME_IMAGE_HREF);
      expect(preloadedSrcs).toContain(SOCKET_LID_IMAGE_HREF);
      expect(preloadedSrcs).toContain(CPU_AM5_IMAGE_HREF);
      expect(preloadedSrcs).toContain(CPU_LGA1700_IMAGE_HREF);
      expect(preloadedSrcs).toContain(RAM_EDGE_STRIP_IMAGE_HREF);
      expect(preloadedSrcs).toContain(RAM_DDR5_FACE_IMAGE_HREF);
      expect(preloadedSrcs).toContain(RAM_DDR4_FACE_IMAGE_HREF);
      expect(preloadedSrcs).toContain(DIMM_CLIP_IMAGE_HREF);
    } finally {
      vi.stubGlobal('Image', OriginalImage);
    }
  });

  it('confirms 22x44 DIMM clip hitboxes and zero overlap among all rendered interactive stage hitboxes', async () => {
    const user = userEvent.setup();
    const { container } = render(<PcBuildLab />);

    const assertNoStageHitboxOverlap = (label: string) => {
      const renderedHitboxes = Array.from(container.querySelectorAll('[data-hitbox]')).map((el) => ({
        id: el.getAttribute('data-hitbox') ?? 'unknown',
        box: {
          x: Number(el.getAttribute('x')),
          y: Number(el.getAttribute('y')),
          w: Number(el.getAttribute('width')),
          h: Number(el.getAttribute('height')),
        },
      }));

      expect(renderedHitboxes.length).toBeGreaterThanOrEqual(11);
      for (const item of renderedHitboxes) {
        if (item.id.startsWith('ram-clip-')) {
          expect(item.box.w, `${label} ${item.id} width`).toBe(22);
          expect(item.box.h, `${label} ${item.id} height`).toBe(44);
        } else {
          expect(item.box.w, `${label} ${item.id} widened width`).toBeGreaterThanOrEqual(46);
          expect(item.box.h, `${label} ${item.id} widened height`).toBeGreaterThanOrEqual(46);
        }
      }

      const renderedDropzones = Array.from(container.querySelectorAll('[data-dropzone]')).map((el) => ({
        id: el.getAttribute('data-dropzone') ?? 'unknown',
        box: {
          x: Number(el.getAttribute('x')),
          y: Number(el.getAttribute('y')),
          w: Number(el.getAttribute('width')),
          h: Number(el.getAttribute('height')),
        },
      }));
      for (const dz of renderedDropzones) {
        if (['A1', 'A2', 'B1', 'B2'].includes(dz.id)) {
          expect(dz.box.w, `${label} dropzone ${dz.id} widened width`).toBe(22);
        }
      }
      for (let i = 0; i < renderedDropzones.length; i += 1) {
        for (let j = i + 1; j < renderedDropzones.length; j += 1) {
          expect(
            rectsOverlap(renderedDropzones[i].box, renderedDropzones[j].box),
            `${label} dropzone overlap: ${renderedDropzones[i].id} <-> ${renderedDropzones[j].id}`,
          ).toBe(false);
        }
      }

      for (let i = 0; i < renderedHitboxes.length; i += 1) {
        for (let j = i + 1; j < renderedHitboxes.length; j += 1) {
          expect(
            rectsOverlap(renderedHitboxes[i].box, renderedHitboxes[j].box),
            `${label} stage hitbox overlap: ${renderedHitboxes[i].id} <-> ${renderedHitboxes[j].id}`,
          ).toBe(false);
        }
      }
    };

    const m2Slot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'M2')!;
    expect(DEFAULT_MOTHERBOARD.decorations.vrm.labelPos.y).toBeLessThan(m2Slot.position.y - 4);

    assertNoStageHitboxOverlap('lever-closed');
    await user.click(screen.getByRole('button', { name: 'Lift CPU socket lever' }));
    expect(document.getElementById('cpu-socket-lever')!.getAttribute('data-angle')).toBe('180');
    assertNoStageHitboxOverlap('lever-open');
  });

  it('enforces CPU assembly layer order, aspect-preserving fit, hinged open-lid transform, and SVG fallbacks', async () => {
    const user = userEvent.setup();
    const { container } = render(<PcBuildLab />);
    const cpuSlot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'CPU')!;

    const assertBefore = (earlier: Element, later: Element, label: string) => {
      expect(
        Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING),
        label,
      ).toBe(true);
    };

    // 1. Empty socket, lid closed (lever_down): board < frame < closed lid < lever
    const boardImg = document.getElementById('board-base-image')!;
    const frame = document.getElementById('cpu-socket-frame')!;
    const frameImg = document.getElementById('cpu-socket-frame-image')!;
    const closedLid = document.getElementById('cpu-socket-plate-closed')!;
    const closedLidImg = closedLid.querySelector('image')!;
    const lever = document.getElementById('cpu-socket-lever-layer')!;

    expect(closedLid).toHaveAttribute('data-variant', 'closed');
    expect(frameImg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    expect(closedLidImg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    assertBefore(boardImg, frame, 'board < frame (closed)');
    assertBefore(frame, closedLid, 'frame < lid (closed)');
    assertBefore(closedLid, lever, 'lid < lever (closed)');

    // 2. Lift lever -> frame stays visible, single lid mirrored upward via CSS scaleY(-1) about top hinge
    await user.click(screen.getByRole('button', { name: 'Lift CPU socket lever' }));
    const openLid = document.getElementById('cpu-socket-plate-open')!;
    const openLidImg = openLid.querySelector('image')!;
    expect(openLid).toHaveAttribute('data-variant', 'open');
    expect(openLidImg.getAttribute('href')).toBe(SOCKET_LID_IMAGE_HREF);
    expect(openLidImg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    expect((openLid as HTMLElement).style.transform).toBe('scaleY(-1)');
    expect((openLid as HTMLElement).style.transformOrigin).toBe(
      `${cpuSlot.position.x + cpuSlot.size.w / 2}px ${cpuSlot.position.y}px`,
    );
    assertBefore(frame, openLid, 'frame < open lid');
    assertBefore(openLid, lever, 'open lid < lever');

    // 3. Rotate AM5 CPU to 0deg and place -> board < frame < cpu-chip-installed < open lid < lever
    const rotateBtn = screen.getByRole('button', { name: /Rotate CPU 90°/i });
    for (let i = 0; i < 3; i += 1) {
      if (screen.queryByText(/0° \(aligned\)/i)) break;
      await user.click(rotateBtn);
    }
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    await user.click(within(tray).getByRole('button', { name: 'CPU (AM5)' }));
    await user.click(screen.getByRole('button', { name: 'CPU socket' }));

    const placedChip = document.getElementById('cpu-chip-installed')!;
    const placedChipImg = placedChip.querySelector('image')!;
    expect(placedChipImg.getAttribute('href')).toBe(CPU_AM5_IMAGE_HREF);
    expect(placedChipImg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    assertBefore(frame, placedChip, 'frame < placed cpu');
    assertBefore(placedChip, document.getElementById('cpu-socket-plate-open')!, 'placed cpu < open lid');

    // Verify LGA1700 decoy chip image and tray 30px thumbnails also preserve aspect
    const trayChipAm5Img = document.querySelector('#tray-chip-cpu_am5 image')!;
    const trayChipLgaImg = document.querySelector('#tray-chip-cpu_lga1700 image')!;
    expect(trayChipAm5Img.getAttribute('href')).toBe(CPU_AM5_IMAGE_HREF);
    expect(trayChipLgaImg.getAttribute('href')).toBe(CPU_LGA1700_IMAGE_HREF);
    expect(trayChipLgaImg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');

    // 4. Lock lever -> frame < cpu-chip-locked < closed-locked lid < lever
    await user.click(screen.getByRole('button', { name: 'Lock CPU socket lever' }));
    const lockedChip = document.getElementById('cpu-chip-locked')!;
    const lockedLid = document.getElementById('cpu-socket-plate-closed')!;
    expect(lockedLid).toHaveAttribute('data-variant', 'closed-locked');
    assertBefore(document.getElementById('cpu-socket-frame')!, lockedChip, 'frame < locked cpu');
    assertBefore(lockedChip, lockedLid, 'locked cpu < locked lid');
    assertBefore(lockedLid, document.getElementById('cpu-socket-lever-layer')!, 'locked lid < lever');

    // Fallback check on locked images when image load fails
    fireEvent.error(document.getElementById('cpu-socket-frame-image')!);
    fireEvent.error(lockedChip.querySelector('image')!);
    fireEvent.error(lockedLid.querySelector('image')!);
    expect(container.querySelector('#cpu-socket-frame path')).toBeInTheDocument();
    expect(lockedChip.querySelector('rect')).toBeInTheDocument();
    expect(lockedLid).toHaveAttribute('data-variant', 'closed-locked');
    expect(lockedLid.querySelector('path')).toBeInTheDocument();
  });

  it('renders CPU tray pin-1 marker cleanly and integrates RAM strip/clips layer order, aspect fit, tray icons, and fallbacks', async () => {
    const user = userEvent.setup();
    const { container } = render(<PcBuildLab />);

    // 1. Tray 30px CPU thumbnails include neutral CSS-var pin-1 marker inside the rotated group
    for (const chipId of ['#tray-chip-cpu_am5', '#tray-chip-cpu_lga1700']) {
      const marker = container.querySelector(`${chipId} [data-pin1-marker="true"]`);
      expect(marker).toBeInTheDocument();
      expect(marker!.getAttribute('fill')).toBe('var(--pc-key-mark)');
      expect(marker!.getAttribute('stroke')).toBe('var(--pc-ink)');
    }

    // 2. Tray DDR5 & DDR4 face-on icons use distinct assets
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    const trayImgs = Array.from(tray.querySelectorAll('img')).map((img) => img.getAttribute('src'));
    expect(trayImgs).toContain(RAM_DDR5_FACE_IMAGE_HREF);
    expect(trayImgs).toContain(RAM_DDR4_FACE_IMAGE_HREF);

    // 3. Open A2 clips and place + seat DDR5 stick -> verify layer order & aspect preservation
    await user.click(screen.getByRole('button', { name: 'Open RAM slot A2 clips' }));
    await user.click(within(tray).getByRole('button', { name: /DDR5 RAM stick 2x/i }));
    await user.click(screen.getByRole('button', { name: 'RAM slot A2' }));

    const boardImg = document.getElementById('board-base-image')!;
    const a2Stick = document.getElementById('ram-stick-a2')!;
    const a2Clips = document.getElementById('ram-clips-a2')!;
    expect(Boolean(boardImg.compareDocumentPosition(a2Stick) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(Boolean(a2Stick.compareDocumentPosition(a2Clips) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

    const stickImages = Array.from(a2Stick.querySelectorAll('image'));
    expect(stickImages).toHaveLength(2);
    for (const im of stickImages) {
      expect(im.getAttribute('href')).toBe(RAM_EDGE_STRIP_IMAGE_HREF);
      expect(im.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    }

    const clipImages = Array.from(a2Clips.querySelectorAll('image'));
    expect(clipImages).toHaveLength(2);
    for (const im of clipImages) {
      expect(im.getAttribute('href')).toBe(DIMM_CLIP_IMAGE_HREF);
      expect(im.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    }

    // Fallback check when RAM strip or clip image fails to load
    fireEvent.error(stickImages[0]);
    fireEvent.error(clipImages[0]);
    expect(a2Stick.querySelector('.pcb-ram-pulse')).toBeInTheDocument();
    expect(a2Stick.querySelectorAll('image')).toHaveLength(0);
    expect(a2Clips.querySelectorAll('image')).toHaveLength(0);
    expect(a2Clips.querySelectorAll('rect').length).toBeGreaterThanOrEqual(4);
  });

  it('integrates standard and tall cooler art with distinct sizes, CSS-var fallbacks, and paste tray icon', () => {
    const coolerSlot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'COOLER')!;
    const { container: svgCheck } = render(
      <svg>
        <CpuCoolerSvg
          id="std-cooler"
          x={coolerSlot.position.x}
          y={coolerSlot.position.y}
          w={coolerSlot.size.w}
          h={coolerSlot.size.h}
          coolerId="cooler"
        />
        <CpuCoolerSvg
          id="tall-cooler"
          x={coolerSlot.position.x}
          y={coolerSlot.position.y}
          w={coolerSlot.size.w}
          h={coolerSlot.size.h}
          coolerId="cooler_tall_am5"
        />
      </svg>,
    );

    expect(svgCheck.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(svgCheck.querySelectorAll('text')).toHaveLength(0);

    const stdImg = svgCheck.querySelector('#std-cooler image')!;
    const tallImg = svgCheck.querySelector('#tall-cooler image')!;
    expect(stdImg).toHaveAttribute('href', COOLER_STANDARD_IMAGE_HREF);
    expect(tallImg).toHaveAttribute('href', COOLER_TALL_IMAGE_HREF);
    expect(stdImg).toHaveAttribute('preserveAspectRatio', 'xMidYMid meet');
    expect(tallImg).toHaveAttribute('preserveAspectRatio', 'xMidYMid meet');
    expect(Number(tallImg.getAttribute('width'))).toBeGreaterThan(Number(stdImg.getAttribute('width')));
    expect(Number(tallImg.getAttribute('height'))).toBeGreaterThan(Number(stdImg.getAttribute('height')));

    fireEvent.error(stdImg);
    expect(svgCheck.querySelector('#std-cooler image')).toBeNull();
    expect(svgCheck.querySelector('#std-cooler rect')).toBeInTheDocument();

    render(<PcBuildLab />);
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    const trayImgs = Array.from(tray.querySelectorAll('img')).map((im) => im.getAttribute('src'));
    expect(trayImgs).toContain(THERMAL_PASTE_IMAGE_HREF);
    expect(trayImgs).toContain(COOLER_STANDARD_IMAGE_HREF);
    expect(trayImgs).toContain(COOLER_TALL_IMAGE_HREF);
  });

  it('integrates M.2 2280 hole standoff, screw, NVMe art, non-rotating Press flat cue, SATA icon, and fallbacks', async () => {
    const user = userEvent.setup();
    render(<PcBuildLab />);

    const m2Slot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'M2')!;
    expect(m2Slot.position.y).toBe(367);
    expect(m2Slot.size.h).toBe(52);
    expect(m2Slot.hotspots.standoff?.cx).toBe(129);
    expect(m2Slot.hotspots.standoff?.cy).toBe(393);
    expect(m2Slot.hotspots.connector?.pivot).toEqual({ x: 384, y: 393 });

    await user.click(screen.getByRole('button', { name: 'sandbox' }));

    const tray = screen.getByRole('group', { name: 'Parts tray' });
    const trayImgs = Array.from(tray.querySelectorAll('img')).map((im) => im.getAttribute('src'));
    expect(trayImgs).toContain(M2_NVME_IMAGE_HREF);
    expect(trayImgs).toContain(SATA_SSD_IMAGE_HREF);
    expect(trayImgs).toContain(getGpuTrayArtMeta('gpu').href);

    const standoffImg = document.querySelector('#m2-standoff-layer image[data-art="m2-standoff"]')!;
    const screwImg = document.querySelector('#m2-standoff-screw image')!;
    expect(standoffImg).toHaveAttribute('href', STANDOFF_IMAGE_HREF);
    expect(screwImg).toHaveAttribute('href', SCREW_IMAGE_HREF);
    expect(standoffImg).toHaveAttribute('preserveAspectRatio', 'xMidYMid meet');
    expect(screwImg).toHaveAttribute('preserveAspectRatio', 'xMidYMid meet');

    // Remove screw -> Loose screw tray gets screw icon; SATA decoy rejected with connector explanation
    await user.click(screen.getByRole('button', { name: 'Remove M.2 screw' }));
    const screwTray = screen.getByLabelText('Loose screws');
    expect(screwTray.querySelector(`img[src="${SCREW_IMAGE_HREF}"]`)).not.toBeNull();

    await user.click(within(tray).getByRole('button', { name: /2.5" SATA SSD/i }));
    await user.click(screen.getByRole('button', { name: 'M.2 SSD slot' }));
    expect(screen.getByText(/SATA data and power cable connector/i)).toBeInTheDocument();

    // Place NVMe SSD -> rotated angled stick, non-rotating Press flat cue
    await user.click(within(tray).getByRole('button', { name: 'NVMe M.2 SSD (2280)' }));
    await user.click(screen.getByRole('button', { name: 'M.2 SSD slot' }));
    const ssd = document.getElementById('m2-ssd-stick')!;
    expect(ssd.getAttribute('data-m2-status')).toBe('ssd_angled');
    expect(ssd.style.transformOrigin).toBe('384px 393px');
    expect(ssd.querySelector('image')).toHaveAttribute('href', M2_NVME_IMAGE_HREF);
    const pressFlatCue = screen.getByTestId('m2-press-cue');
    expect(pressFlatCue).toHaveTextContent('Press flat');
    expect(ssd.contains(pressFlatCue)).toBe(false);

    // Fallback check when M.2 image fails
    fireEvent.error(ssd.querySelector('image')!);
    expect(ssd.querySelector('image')).toBeNull();
    expect(ssd.querySelector('rect')).toBeInTheDocument();
  });

  it('keeps inactive checklist sub-steps collapsed, removes CPU swatch rectangles, and prevents board label overlap', async () => {
    const user = userEvent.setup();
    render(<PcBuildLab />);

    // Checklist hides all sub-steps initially until unlocked with XP
    expect(screen.queryByLabelText('Install CPU sub-steps')).toBeNull();
    expect(screen.queryByLabelText('Mount cooler sub-steps')).toBeNull();
    expect(screen.queryByLabelText('Insert RAM sub-steps')).toBeNull();

    // Unlock active step sub-steps with XP -> reveals only active step (Install CPU)
    act(() => {
      useStreakByteStore.setState({ labBonusXp: 600 });
    });
    await user.click(
      screen.getByRole('button', { name: /Unlock 3 specific steps for Install CPU \(300 XP\)/i }),
    );
    expect(screen.getByLabelText('Install CPU sub-steps')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mount cooler sub-steps')).toBeNull();
    expect(screen.queryByLabelText('Insert RAM sub-steps')).toBeNull();

    // CPU tray buttons omit neon color swatch <i> rectangles while preserving rotatable tray graphic
    const tray = screen.getByRole('group', { name: 'Parts tray' });
    const am5Btn = within(tray).getByRole('button', { name: 'CPU (AM5)' });
    const lgaBtn = within(tray).getByRole('button', { name: 'CPU (LGA1700)' });
    expect(am5Btn.querySelector('i')).toBeNull();
    expect(lgaBtn.querySelector('i')).toBeNull();

    const rotBtn = within(tray).getByRole('button', { name: 'Rotate CPU (AM5) graphic' });
    expect(rotBtn).toBeInTheDocument();
    await user.click(rotBtn);

    // Calibrated board label & badge spacing invariants
    const dimmA1 = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'A1')!;
    const m2Slot = DEFAULT_MOTHERBOARD.slots.find((s) => s.slotId === 'M2')!;
    expect(DEFAULT_MOTHERBOARD.ramGroup.labelPos.y - dimmA1.labelPos!.y).toBeGreaterThanOrEqual(18);
    expect(DEFAULT_MOTHERBOARD.ramGroup.badge.cx).toBeLessThan(dimmA1.position.x);
    expect(DEFAULT_MOTHERBOARD.decorations.vrm.labelPos.y).toBeLessThan(m2Slot.position.y - 4);
  });
});
