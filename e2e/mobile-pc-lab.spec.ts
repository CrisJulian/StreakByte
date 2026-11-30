import { expect, test, type Locator, type Page } from '@playwright/test';

async function enterPcBuildLabMobile(page: Page) {
  await page.route('**supabase.co/**', (route) => route.abort());
  await page.route('**generativelanguage.googleapis.com/**', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

  await page.evaluate(() => {
    window.localStorage.setItem(
      'streakbyte-session',
      JSON.stringify({
        state: {
          isGuest: true,
          authUser: {
            id: 'local-guest',
            email: 'guest@streakbyte.local',
            displayName: 'Guest Learner',
          },
        },
        version: 0,
      }),
    );
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back, Guest' })).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Leaderboard' }).tap();
  await page.getByRole('button', { name: 'Earn XP: resume lesson' }).tap();
  const setupDialog = page.getByRole('dialog', { name: 'Session setup' });
  await expect(setupDialog).toBeVisible();
  await setupDialog.getByRole('button', { name: 'Start lesson' }).tap();
  await expect(page.getByRole('heading', { name: 'Build a PC' })).toBeVisible();
}

async function selectRegion(page: Page, regionLabel: string, expectedViewBox: string) {
  const regionBar = page.getByRole('group', { name: 'Board zoom regions' });
  const btn = regionBar.getByRole('button', { name: regionLabel, exact: true });
  await btn.scrollIntoViewIfNeeded();
  await btn.tap();
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  await page.waitForFunction(
    (vb) => document.querySelector('svg.pcb')?.getAttribute('viewBox') === vb,
    expectedViewBox,
    { timeout: 3000 },
  );
}

async function assertTargetMin24(page: Page, selector: string, label: string) {
  const dims = await page.evaluate((sel) => {
    const svg = document.querySelector('svg.pcb')!;
    const el = document.querySelector(sel)!;
    const svgRect = svg.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const visibleW = Math.max(0, Math.min(r.right, svgRect.right) - Math.max(r.left, svgRect.left));
    const visibleH = Math.max(0, Math.min(r.bottom, svgRect.bottom) - Math.max(r.top, svgRect.top));
    return {
      w: r.width,
      h: r.height,
      visibleW,
      visibleH,
    };
  }, selector);

  expect(dims.w, `${label} width CSS px`).toBeGreaterThanOrEqual(24);
  expect(dims.h, `${label} height CSS px`).toBeGreaterThanOrEqual(24);
  expect(dims.visibleW, `${label} visible width CSS px`).toBeGreaterThanOrEqual(24);
  expect(dims.visibleH, `${label} visible height CSS px`).toBeGreaterThanOrEqual(24);
}

async function tapControl(locator: Locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  await locator.tap();
}

async function ensureSelected(locator: Locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  if ((await locator.getAttribute('aria-pressed')) !== 'true') {
    await locator.tap();
  }
}

async function getVisibleSvgTargetCenter(locator: Locator) {
  const svgLoc = locator.locator('xpath=ancestor::*[local-name()="svg"]');
  await svgLoc.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  const svgBox = await svgLoc.boundingBox();
  const targetBox = await locator.boundingBox();
  expect(svgBox).not.toBeNull();
  expect(targetBox).not.toBeNull();
  const ix0 = Math.max(targetBox!.x, svgBox!.x);
  const iy0 = Math.max(targetBox!.y, svgBox!.y);
  const ix1 = Math.min(targetBox!.x + targetBox!.width, svgBox!.x + svgBox!.width);
  const iy1 = Math.min(targetBox!.y + targetBox!.height, svgBox!.y + svgBox!.height);
  expect(ix1).toBeGreaterThan(ix0);
  expect(iy1).toBeGreaterThan(iy0);
  return { x: (ix0 + ix1) / 2, y: (iy0 + iy1) / 2 };
}

async function tapVisibleSvgTarget(page: Page, locator: Locator) {
  const { x, y } = await getVisibleSvgTargetCenter(locator);
  await page.touchscreen.tap(x, y);
}

async function holdVisibleSvgTarget(page: Page, locator: Locator, holdMs = 600) {
  const { x, y } = await getVisibleSvgTargetCenter(locator);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(holdMs);
  await page.mouse.up();
}

test('mobile iPhone touch smoke flow using region bar and >=24x24 CSS px zoomed targets', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await enterPcBuildLabMobile(page);

  const regionBar = page.getByRole('group', { name: 'Board zoom regions' });
  await expect(regionBar).toBeVisible();
  // Mobile overview hides text labels while keeping numbered step badges
  await expect(page.locator('svg.pcb .pcb-overlay-label')).toHaveCount(0);

  // Measure every zoomed region interactive target >= 24x24 CSS px
  await selectRegion(page, 'RAM top', '392 0 210 207');
  for (const id of ['A1', 'A2', 'B1', 'B2']) {
    await assertTargetMin24(page, `[data-hitbox="ram-clip-top-${id}"]`, `ram-clip-top-${id}`);
    await assertTargetMin24(page, `[data-dropzone="${id}"]`, `ram_top dropzone ${id}`);
  }

  await selectRegion(page, 'RAM bottom', '392 264 210 207');
  for (const id of ['A1', 'A2', 'B1', 'B2']) {
    await assertTargetMin24(page, `[data-hitbox="ram-clip-bottom-${id}"]`, `ram-clip-bottom-${id}`);
    await assertTargetMin24(page, `[data-dropzone="${id}"]`, `ram_bottom dropzone ${id}`);
  }

  await selectRegion(page, 'M.2', '96 210 324 319');
  await assertTargetMin24(page, '[data-hitbox="m2-standoff-screw"]', 'm2-standoff-screw');
  await assertTargetMin24(page, '[data-dropzone="M2"]', 'm2 dropzone');

  await selectRegion(page, 'PCIe', '122 314 280 276');
  await assertTargetMin24(page, '[data-hitbox="pcie-x16-latch"]', 'pcie-x16-latch');
  await assertTargetMin24(page, '[data-dropzone="PCIE"]', 'pcie dropzone');

  await selectRegion(page, 'CPU', '174 32 300 295');
  await assertTargetMin24(page, '[data-hitbox="cpu-socket-lever"]', 'cpu-socket-lever (closed)');
  await assertTargetMin24(page, '[data-dropzone="CPU"]', 'cpu dropzone');

  // Step 1: Lift lever, verify open lever hitbox >= 24x24, rotate & place AM5 CPU, lock lever
  await tapControl(page.getByRole('button', { name: 'Lift CPU socket lever' }));
  await assertTargetMin24(page, '[data-hitbox="cpu-socket-lever"]', 'cpu-socket-lever (open)');

  const rotateBtn = page.getByRole('button', { name: /Rotate CPU 90°/i });
  for (let i = 0; i < 3; i += 1) {
    if (await page.getByText(/0° \(aligned\)/i).isVisible()) break;
    await tapControl(rotateBtn);
  }
  const tray = page.getByRole('group', { name: 'Parts tray' });
  await tapControl(tray.getByRole('button', { name: 'CPU (AM5)', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'CPU socket', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'Lock CPU socket lever', exact: true }));
  await expect(page.getByText('Step 2 of 12')).toBeVisible();

  // Step 2: Measure COOLER dropzone >= 24x24, apply thermal paste & mount cooler via tap
  await selectRegion(page, 'CPU', '174 32 300 295');
  await assertTargetMin24(page, '[data-dropzone="COOLER"]', 'cooler dropzone');
  await tapControl(tray.getByRole('button', { name: 'Thermal paste', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'CPU cooler mount', exact: true }));
  await tapControl(tray.getByRole('button', { name: 'CPU cooler (AM5)', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'CPU cooler mount', exact: true }));
  await expect(page.getByText('Step 3 of 12')).toBeVisible();

  // Step 3: Open all RAM clips in zoomed RAM region, insert & seat A2 and B2
  await tapControl(tray.getByRole('button', { name: /DDR5 RAM stick 2x/i }));
  await expect(regionBar.getByRole('button', { name: 'RAM top', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.waitForFunction(
    () => document.querySelector('svg.pcb')?.getAttribute('viewBox') === '392 0 210 207',
  );
  await tapControl(page.getByRole('button', { name: 'Open all RAM clips' }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'RAM slot A2', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'RAM slot A2', exact: true }));
  await ensureSelected(tray.getByRole('button', { name: /DDR5 RAM stick 1x/i }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'RAM slot B2', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'RAM slot B2', exact: true }));
  await expect(page.getByText('Step 4 of 12')).toBeVisible();

  // Step 4: M.2 auto-zoom -> remove screw, insert NVMe, press flat, place screw, fasten
  await tapControl(tray.getByRole('button', { name: 'NVMe M.2 SSD (2280)', exact: true }));
  await page.waitForFunction(
    () => document.querySelector('svg.pcb')?.getAttribute('viewBox') === '96 210 324 319',
  );
  await holdVisibleSvgTarget(page, page.getByRole('button', { name: 'Remove M.2 screw', exact: true }), 600);
  const screwTray = page.getByLabel('Loose screws');
  await expect(screwTray.getByRole('button', { name: 'M.2 screw', exact: true })).toBeVisible();
  await ensureSelected(tray.getByRole('button', { name: 'NVMe M.2 SSD (2280)', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'M.2 SSD slot', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'M.2 SSD slot', exact: true }));
  await tapControl(screwTray.getByRole('button', { name: 'M.2 screw', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'M.2 SSD slot', exact: true }));
  await holdVisibleSvgTarget(page, page.getByRole('button', { name: 'Fasten M.2 screw', exact: true }), 600);
  await expect(page.getByText('Step 5 of 12')).toBeVisible();

  // Step 5: PCIe auto-zoom -> open latch, insert GPU, tap to seat
  await tapControl(tray.getByRole('button', { name: 'Graphics card', exact: true }));
  await page.waitForFunction(
    () => document.querySelector('svg.pcb')?.getAttribute('viewBox') === '122 314 280 276',
  );
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'Open PCIe latch', exact: true }));
  await ensureSelected(tray.getByRole('button', { name: 'Graphics card', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'PCIe x16 graphics card slot', exact: true }));
  await tapVisibleSvgTarget(page, page.locator('#gpu-card-installed'));
  await expect(page.getByText('Step 6 of 12')).toBeVisible();

  // Steps 6-12: Case stage via taps -> POST OK -> 12 / 12
  await tapControl(page.getByRole('button', { name: 'Install the board in the case', exact: true }));
  const caseTray = page.getByRole('group', { name: 'Parts tray' });
  await tapControl(caseTray.getByRole('button', { name: 'ATX Mid-Tower Case', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'PC case bench', exact: true }));
  await expect(page.getByText('Step 7 of 12')).toBeVisible();

  await tapControl(caseTray.getByRole('button', { name: 'Rear I/O shield', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'Rear I/O shield cutout', exact: true }));
  await expect(page.getByText('Step 8 of 12')).toBeVisible();

  await tapControl(caseTray.getByRole('button', { name: 'Assembled AM5 board', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'Motherboard standoffs bay', exact: true }));
  for (let i = 1; i <= 4; i += 1) {
    await ensureSelected(screwTray.getByRole('button', { name: /Motherboard screw/i }));
    await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'Motherboard standoffs bay', exact: true }));
    await holdVisibleSvgTarget(page, page.getByRole('button', { name: `Fasten motherboard screw mb_screw_${i}`, exact: true }), 600);
  }
  await expect(page.getByText('Step 9 of 12')).toBeVisible();

  await tapControl(caseTray.getByRole('button', { name: '650W Modular PSU', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'PSU mount bay', exact: true }));
  for (let i = 1; i <= 2; i += 1) {
    await ensureSelected(screwTray.getByRole('button', { name: /PSU screw/i }));
    await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'PSU mount bay', exact: true }));
    await holdVisibleSvgTarget(page, page.getByRole('button', { name: `Fasten PSU screw psu_screw_${i}`, exact: true }), 600);
  }
  await expect(page.getByText('Step 10 of 12')).toBeVisible();

  await tapControl(screwTray.getByRole('button', { name: 'GPU bracket screw', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'GPU rear expansion bracket', exact: true }));
  await holdVisibleSvgTarget(page, page.getByRole('button', { name: 'Fasten GPU bracket screw gpu_screw_1', exact: true }), 600);
  await expect(page.getByText('Step 11 of 12')).toBeVisible();

  await tapControl(caseTray.getByRole('button', { name: '24-pin ATX Cable', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'PSU 24-pin ATX port', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: '24-pin ATX header', exact: true }));

  await tapControl(caseTray.getByRole('button', { name: 'EPS 8-pin (CPU)', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'PSU CPU EPS port', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'CPU 8-pin EPS header', exact: true }));

  await tapControl(caseTray.getByRole('button', { name: 'PCIe 8-pin (GPU)', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'PSU PCIe VGA port', exact: true }));
  await tapVisibleSvgTarget(page, page.getByRole('button', { name: 'GPU 8-pin PCIe power header', exact: true }));
  await expect(page.getByText('Step 12 of 12')).toBeVisible();

  await tapControl(page.getByRole('button', { name: 'Power on', exact: true }));
  const bootMonitor = page.getByRole('region', { name: 'POST & Boot monitor' });
  await expect(bootMonitor.getByText(/POST OK/i)).toBeVisible();
  await tapControl(bootMonitor.getByRole('button', { name: 'Continue to summary', exact: true }));
  await expect(page.getByText('12 / 12')).toBeVisible();
});

test('tablet width (481..768px) stays on overview without auto-zoom and caps optional zoom at <=1.2x', async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await enterPcBuildLabMobile(page);

  await expect(page.getByRole('group', { name: 'Board zoom regions' })).toHaveCount(0);
  const svg = page.locator('svg.pcb');
  await expect(svg).toHaveAttribute('viewBox', '0 0 640 630');

  const tray = page.getByRole('group', { name: 'Parts tray' });
  await tapControl(tray.getByRole('button', { name: /DDR5 RAM stick 2x/i }));
  await expect(svg).toHaveAttribute('viewBox', '0 0 640 630');

  await tapControl(page.getByRole('button', { name: /Zoom OFF/i }));
  await selectRegion(page, 'RAM top', '106 0 534 525');
});
