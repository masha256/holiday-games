import { expect, test, type Page } from '@playwright/test';

const THINKING = 'CPU is thinking…';

const cell = (page: Page, i: number) => page.locator('.ttt-cell').nth(i);
const status = (page: Page) => page.locator('.ttt-status');

async function openGame(page: Page, mode: 'CPU Easy' | 'CPU Hard' | '2 players'): Promise<void> {
  await page.goto('/');
  await page.locator('a.card[href="#/tic-tac-toe"]').click();
  await page.getByRole('button', { name: mode, exact: true }).click();
}

/** Counts non-transparent pixels on the ambient effects canvas. */
function ambientInkedPixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas[data-layer="ambient"]')!;
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) n++;
    return n;
  });
}

test('home → card → 2 players → X wins', async ({ page }) => {
  await openGame(page, '2 players');
  await expect(status(page)).toHaveText('X to move');
  for (const i of [0, 3, 1, 4, 2]) await cell(page, i).click();
  await expect(status(page)).toHaveText('X wins!');
  await expect(page.locator('.ttt-cell--win')).toHaveCount(3);
});

test('hard mode never lets the player win', async ({ page }) => {
  await openGame(page, 'CPU Hard');
  await expect(status(page)).toHaveText('Your move');
  while ((await status(page).textContent()) === 'Your move') {
    await page.getByRole('button', { name: /, empty$/ }).first().click();
    await expect(status(page)).not.toHaveText(THINKING);
  }
  await expect(status(page)).toHaveText(/^(Draw|CPU wins)$/);
});

test('?theme=christmas applies', async ({ page }) => {
  await page.goto('/?theme=christmas');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas');
});

test('switching theme mid-game keeps marks', async ({ page }) => {
  await openGame(page, '2 players');
  await cell(page, 0).click();
  await cell(page, 4).click();
  await page.getByRole('combobox', { name: 'Theme' }).selectOption({ label: 'Retro' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'default');
  await expect(cell(page, 0)).toHaveAttribute('aria-label', 'Row 1, column 1, X');
  await expect(cell(page, 4)).toHaveAttribute('aria-label', 'Row 2, column 2, O');
});

test('unknown route goes home', async ({ page }) => {
  await page.goto('/#/nope');
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('a.card[href="#/tic-tac-toe"]')).toBeVisible();
});

test.describe('ambient snow', () => {
  test('draws without reduced motion (control)', async ({ page }) => {
    await page.goto('/?theme=christmas');
    await page.waitForTimeout(1000);
    expect(await ambientInkedPixels(page)).toBeGreaterThan(0);
  });

  test.describe(() => {
    test.use({ reducedMotion: 'reduce' });

    test('reduced motion disables snow', async ({ page }) => {
      await page.goto('/?theme=christmas');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas');
      await page.waitForTimeout(500);
      expect(await ambientInkedPixels(page)).toBe(0);
    });
  });
});
