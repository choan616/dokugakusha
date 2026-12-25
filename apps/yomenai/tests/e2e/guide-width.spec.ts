// 사용 안내서가 폰 폭에서 가로로 밀리지 않는지 본다 (2026-12-26 사용자 보고).
// 문서만이 아니라 표를 감싼 상자(.scroll)도 잰다 — 상자 안에서 따로 밀리는 것도 가로 스크롤이다.
import { expect, test } from '@playwright/test'

for (const width of [320, 375, 430]) {
  test(`안내서는 ${width}px 에서 가로 스크롤이 없다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/guide.html')
    await expect(page.locator('.masthead')).toBeVisible()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))

    const over = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.scroll')].map(
        (el) => el.scrollWidth - el.clientWidth,
      ),
    )
    // 앞이 문서, 뒤가 표 셋
    expect(over).toEqual([0, 0, 0, 0])
  })
}
