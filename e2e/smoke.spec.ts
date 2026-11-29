import { expect, test, type Page } from '@playwright/test';
import { ALL_QUIZ_QUESTIONS } from '../src/data/quizBank';

async function enterAsGuest(page: Page) {
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Continue as Guest/i })).toHaveCount(0);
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
}

test.beforeEach(async ({ page }) => {
  await page.route('**supabase.co/**', (route) => route.abort());
  await page.route('**generativelanguage.googleapis.com/**', (route) => route.abort());
});

test('guest entry, theme toggle, and curriculum navigation', async ({ page }) => {
  await page.goto('/');
  await enterAsGuest(page);

  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Curriculum' }).click();
  await expect(page.getByRole('heading', { name: 'Hardware Basics', level: 1 })).toBeVisible();
});

test('learn to quiz completion persists across reload', async ({ page }) => {
  await page.goto('/');
  await enterAsGuest(page);

  await expect(page.getByRole('button', { name: 'Read lesson' })).toHaveCount(0);
  await page.getByRole('button', { name: /Start lesson/i }).click();
  await expect(page.getByRole('heading', { name: /Inside the PC/i, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Take the quiz' }).click();

  for (let i = 0; i < 15; i += 1) {
    // Questions are random, so look up the correct answer for the prompt on screen.
    const prompt = (await page.locator('#quiz-prompt').innerText()).trim();
    const question = ALL_QUIZ_QUESTIONS.find((q) => q.id.startsWith('hw-1-') && q.prompt === prompt);
    expect(question, `unknown prompt: ${prompt}`).toBeDefined();
    await page.getByText(question!.choices[question!.correctIndex], { exact: true }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.getByText('Correct!')).toBeVisible();
    await page.getByRole('button', { name: i === 14 ? 'See results' : 'Next question' }).click();
  }

  await expect(page.getByText('100%')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: '1 day streak' })).toBeVisible();
  await expect(page.getByTitle('Total XP')).toContainText('110');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Curriculum' }).click();

  const lessonRow = page.locator('li', { hasText: 'Inside the PC' });
  await expect(lessonRow).toHaveAttribute('data-status', 'done');
  await expect(lessonRow.getByText('Completed')).toBeVisible();
});

test('real pointer drag-and-drop in PcBuildLab', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 1080 });
  await page.goto('/');
  await enterAsGuest(page);

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Leaderboard' }).click();
  await page.getByRole('button', { name: 'Earn XP: resume lesson' }).click();
  const setupDialog = page.getByRole('dialog', { name: 'Session setup' });
  await expect(setupDialog).toBeVisible();
  await setupDialog.getByRole('button', { name: 'Start lesson' }).click();

  await expect(page.getByRole('heading', { name: 'Build a PC' })).toBeVisible();

  const tray = page.getByRole('group', { name: 'Parts tray' });

  // Step 1: Lift lever, align CPU, place AM5 CPU, and lock lever
  await page.getByRole('button', { name: 'Lift CPU socket lever' }).click();
  const rotateBtn = page.getByRole('button', { name: /Rotate CPU 90°/i });
  for (let i = 0; i < 3; i += 1) {
    if (await page.getByText(/0° \(aligned\)/i).isVisible()) break;
    await rotateBtn.click();
  }
  await tray.getByRole('button', { name: 'CPU (AM5)', exact: true }).click();
  await page.getByRole('button', { name: 'CPU socket', exact: true }).click();
  await page.getByRole('button', { name: 'Lock CPU socket lever', exact: true }).click();
  await expect(page.getByText('Step 2 of 12')).toBeVisible();

  // Step 2: Apply thermal paste, then mount AM5 cooler
  await tray.getByRole('button', { name: 'Thermal paste', exact: true }).click();
  await page.getByRole('button', { name: 'CPU cooler mount', exact: true }).click();
  await tray.getByRole('button', { name: 'CPU cooler (AM5)', exact: true }).click();
  await page.getByRole('button', { name: 'CPU cooler mount', exact: true }).click();
  await expect(page.getByText('Step 3 of 12')).toBeVisible();

  // Step 3: Open clips on A2 and B2, drag DDR5 sticks into each slot, and press to seat
  await page.getByRole('button', { name: 'Open RAM slot A2 clips', exact: true }).click();
  await page.getByRole('button', { name: 'Open RAM slot B2 clips', exact: true }).click();

  const dragButtonToSlot = async (
    partBtn: ReturnType<Page['getByRole']>,
    slotAriaName: string,
  ) => {
    const slotEl = page.getByRole('button', { name: slotAriaName, exact: true });
    await partBtn.scrollIntoViewIfNeeded();
    const partBox = await partBtn.boundingBox();
    const slotBox = await slotEl.boundingBox();
    expect(partBox).not.toBeNull();
    expect(slotBox).not.toBeNull();

    const startX = partBox!.x + partBox!.width / 2;
    const startY = partBox!.y + partBox!.height / 2;
    const endX = slotBox!.x + slotBox!.width / 2;
    const endY = slotBox!.y + slotBox!.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    // Exceed MouseSensor's 6px activationConstraint so @dnd-kit enters dragging state and measures droppables
    await page.mouse.move(startX - 12, startY - 12, { steps: 4 });
    await page.mouse.move(endX, endY, { steps: 15 });
    await page.mouse.up();
    // Wait out @dnd-kit MouseSensor's ~50ms post-drag preventClick capture window
    await page.waitForTimeout(80);
  };

  await dragButtonToSlot(tray.getByRole('button', { name: /DDR5 RAM stick 2x/i }), 'RAM slot A2');
  await expect(tray.getByRole('button', { name: /DDR5 RAM stick 1x/i })).toBeVisible();
  await page.getByRole('button', { name: 'RAM slot A2', exact: true }).click();

  await dragButtonToSlot(tray.getByRole('button', { name: /DDR5 RAM stick 1x/i }), 'RAM slot B2');
  await expect(tray.getByRole('button', { name: /DDR5 RAM installed/i })).toBeVisible();
  await page.getByRole('button', { name: 'RAM slot B2', exact: true }).click();
  await expect(page.getByText('Step 4 of 12')).toBeVisible();

  // Step 4: Remove M.2 screw (hold), drag NVMe SSD, press flat, drag screw from Loose screws, fasten (hold)
  const holdButton = async (ariaName: string, holdMs: number) => {
    const btn = page.getByRole('button', { name: ariaName, exact: true });
    const box = await btn.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(holdMs);
    await page.mouse.up();
  };

  const screwTray = page.getByLabel('Loose screws');
  await holdButton('Remove M.2 screw', 600);
  await expect(screwTray.getByRole('button', { name: 'M.2 screw', exact: true })).toBeVisible();

  await dragButtonToSlot(
    tray.getByRole('button', { name: 'NVMe M.2 SSD (2280)', exact: true }),
    'M.2 SSD slot',
  );
  await expect(page.getByTestId('m2-press-cue')).toBeVisible();

  await page.getByRole('button', { name: 'M.2 SSD slot', exact: true }).click();
  await expect(
    page.getByRole('note', { name: 'Build warnings' }).getByText(/M\.2 SSD is not secured\./i),
  ).toBeVisible();

  await dragButtonToSlot(
    screwTray.getByRole('button', { name: 'M.2 screw', exact: true }),
    'M.2 SSD slot',
  );
  await expect(screwTray.getByText(/No loose screws/i)).toBeVisible();

  await holdButton('Fasten M.2 screw', 600);
  await expect(page.getByText('Step 5 of 12')).toBeVisible();

  // Step 5: Open PCIe latch, drag GPU to slot, press to seat -> Step 6 (Case stage)
  await page.getByRole('button', { name: 'Open PCIe latch', exact: true }).click();
  await dragButtonToSlot(
    tray.getByRole('button', { name: 'Graphics card', exact: true }),
    'PCIe x16 graphics card slot',
  );
  await expect(page.getByTestId('gpu-press-cue')).toBeVisible();
  await page.locator('#gpu-card-installed').click();
  await expect(page.getByText('Step 6 of 12')).toBeVisible();

  // Case stage: enter, pick ATX Mid-Tower Case, fit I/O shield, lower board & fasten 4 screws, install 650W PSU & 2 screws, fasten GPU bracket
  await page.getByRole('button', { name: 'Install the board in the case', exact: true }).click();
  const caseTray = page.getByRole('group', { name: 'Parts tray' });
  await dragButtonToSlot(
    caseTray.getByRole('button', { name: 'ATX Mid-Tower Case', exact: true }),
    'PC case bench',
  );
  await expect(page.getByText('Step 7 of 12')).toBeVisible();

  await dragButtonToSlot(
    caseTray.getByRole('button', { name: 'Rear I/O shield', exact: true }),
    'Rear I/O shield cutout',
  );
  await expect(page.getByText('Step 8 of 12')).toBeVisible();

  await dragButtonToSlot(
    caseTray.getByRole('button', { name: 'Assembled AM5 board', exact: true }),
    'Motherboard standoffs bay',
  );
  await expect(caseTray.getByRole('button', { name: 'Board seated', exact: true })).toBeVisible();
  for (let i = 1; i <= 4; i += 1) {
    await screwTray.getByRole('button', { name: /Motherboard screw/i }).click();
    await page.getByRole('button', { name: 'Motherboard standoffs bay', exact: true }).click();
    await holdButton(`Fasten motherboard screw mb_screw_${i}`, 600);
  }
  await expect(page.getByText('Step 9 of 12')).toBeVisible();

  await dragButtonToSlot(
    caseTray.getByRole('button', { name: '650W Modular PSU', exact: true }),
    'PSU mount bay',
  );
  await expect(caseTray.getByRole('button', { name: '650W PSU placed', exact: true })).toBeVisible();
  for (let i = 1; i <= 2; i += 1) {
    const psuScrewBtn = screwTray.getByRole('button', { name: /PSU screw/i });
    await expect(psuScrewBtn).toBeEnabled();
    await psuScrewBtn.click();
    await expect(psuScrewBtn).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'PSU mount bay', exact: true }).click();
    await holdButton(`Fasten PSU screw psu_screw_${i}`, 600);
  }
  await expect(page.getByText('Step 10 of 12')).toBeVisible();

  await dragButtonToSlot(
    screwTray.getByRole('button', { name: 'GPU bracket screw', exact: true }),
    'GPU rear expansion bracket',
  );
  await holdButton('Fasten GPU bracket screw gpu_screw_1', 600);
  await expect(page.getByText('Step 11 of 12')).toBeVisible();

  // Step 11: Connect 24-pin ATX, EPS 8-pin, and PCIe 8-pin power cables
  await dragButtonToSlot(
    caseTray.getByRole('button', { name: '24-pin ATX Cable', exact: true }),
    'PSU 24-pin ATX port',
  );
  await dragButtonToSlot(
    caseTray.getByRole('button', { name: /24-pin ATX Cable/i }),
    '24-pin ATX header',
  );

  await caseTray.getByRole('button', { name: 'EPS 8-pin (CPU)', exact: true }).click();
  await page.getByRole('button', { name: 'PSU CPU EPS port', exact: true }).click();
  await page.getByRole('button', { name: 'CPU 8-pin EPS header', exact: true }).click();

  await caseTray.getByRole('button', { name: 'PCIe 8-pin (GPU)', exact: true }).click();
  await page.getByRole('button', { name: 'PSU PCIe VGA port', exact: true }).click();
  await page.getByRole('button', { name: 'GPU 8-pin PCIe power header', exact: true }).click();
  await expect(page.getByText('Step 12 of 12')).toBeVisible();

  // Step 12: Power on -> POST OK -> Continue to summary -> Lesson complete (12 / 12)
  await page.getByRole('button', { name: 'Power on', exact: true }).click();
  const bootMonitor = page.getByRole('region', { name: 'POST & Boot monitor' });
  await expect(bootMonitor).toBeVisible();
  await expect(bootMonitor.getByText(/POST OK/i)).toBeVisible();
  await expect(page.getByText('All steps done')).toBeVisible();

  await bootMonitor.getByRole('button', { name: 'Continue to summary', exact: true }).click();
  await expect(page.getByText('12 / 12')).toBeVisible();
});

test('offline study buddy fallback when external requests are blocked', async ({ page }) => {
  await page.goto('/');
  await enterAsGuest(page);

  await page.getByRole('button', { name: 'Open study buddy chat' }).click();
  const chatDialog = page.getByRole('dialog', { name: 'Study buddy chat' });
  await expect(chatDialog).toBeVisible();

  await chatDialog.getByRole('button', { name: 'Explain the RAM key notch' }).click();
  await expect(chatDialog.getByText(/off-centre on the gold pins/i)).toBeVisible();
});

test('oauth redirect error displays alert and cleans URL', async ({ page }) => {
  await page.goto('/?error=access_denied&error_description=Google+sign-in+was+cancelled');
  await expect(page.getByRole('alert')).toHaveText('Google sign-in was cancelled');
  const search = await page.evaluate(() => window.location.search);
  expect(search).toBe('');
});
