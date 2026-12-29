// 찾기 입력창이 커서 자리를 따르는지 — 커서를 옮기거나 일부를 골라도 지우기가 맨 뒤부터 지우던 문제
// (2026-12-29 사용자 보고). 편집은 브라우저 엔진이 하는 일이라 크롬과 WebKit 둘 다로 돈다(playwright.config.ts).
import { expect, test, type Page } from '@playwright/test'

const input = (page: Page) => page.locator('.search-input')

async function openSearch(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.getByRole('button', { name: '세션 시작' })).toBeEnabled({ timeout: 20_000 })
  await page.getByRole('button', { name: '찾기', exact: true }).click()
  await input(page).click()
}

/** 값을 채우고 커서(또는 선택 영역)를 놓는다 — 손가락으로 커서를 옮긴 것과 같은 상태다 */
async function place(page: Page, value: string, start: number, end = start): Promise<void> {
  await input(page).fill(value)
  await expect(input(page)).toHaveValue(value)
  await input(page).evaluate(
    (el, [s, e]) => (el as HTMLInputElement).setSelectionRange(s!, e!),
    [start, end],
  )
}

/** 값과 커서를 한 줄로 본다 — `こ|き`. 선택이 남아 있으면 `こ[う]き` */
async function expectField(page: Page, want: string): Promise<void> {
  await expect
    .poll(() =>
      input(page).evaluate((node) => {
        const el = node as HTMLInputElement
        const s = el.selectionStart ?? -1
        const e = el.selectionEnd ?? -1
        const v = el.value
        return s === e ? `${v.slice(0, s)}|${v.slice(s)}` : `${v.slice(0, s)}[${v.slice(s, e)}]${v.slice(e)}`
      }),
    )
    .toBe(want)
}

test.describe('앱 자판', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 667 } })

  test.beforeEach(async ({ page, browserName }) => {
    // 데스크톱 WebKit 은 손가락 기기로 안 보일 수 있다 — 자판을 띄우는 조건 하나만 맞춰 준다
    if (browserName === 'webkit') {
      await page.addInitScript(() => {
        const real = window.matchMedia.bind(window)
        window.matchMedia = (q: string) => {
          const mq = real(q)
          if (q === '(hover: none) and (pointer: coarse)') {
            Object.defineProperty(mq, 'matches', { get: () => true })
          }
          return mq
        }
      })
    }
    await openSearch(page)
    await expect(page.locator('.keypad')).toBeVisible()
  })

  const press = async (page: Page, ...keys: string[]) => {
    for (const k of keys) {
      await page.locator('.keypad').getByRole('button', { name: k, exact: true }).click()
    }
  }

  test('중간 커서에서 지우면 커서 앞 글자가 지워지고, 맨 앞에서는 아무것도 안 지워진다', async ({ page }) => {
    await place(page, 'こうしょう', 2)
    await press(page, '지우기')
    await expectField(page, 'こ|しょう')
    await press(page, '지우기')
    await expectField(page, '|しょう')
    await press(page, '지우기')
    await expectField(page, '|しょう')
  })

  test('고른 부분만 지워진다 — 전체를 고르면 비워진다', async ({ page }) => {
    await place(page, 'こうしょう', 1, 3)
    await press(page, '지우기')
    await expectField(page, 'こ|ょう')
    await place(page, 'こうしょう', 0, 5)
    await press(page, '지우기')
    await expectField(page, '|')
  })

  test('중간 커서에 친 로마자는 그 자리에서 가나가 되고 커서가 따라간다', async ({ page }) => {
    await place(page, 'こき', 1)
    await press(page, 'k', 'y', 'a')
    await expectField(page, 'こきゃ|き')
    // 이어 쳐도 같은 자리다
    await press(page, 'k', 'u')
    await expectField(page, 'こきゃく|き')

    // 촉음
    await place(page, 'こき', 1)
    await press(page, 't', 't', 'a')
    await expectField(page, 'こった|き')

    // n 은 뒤에 가나가 있어도 서둘러 ん 이 되지 않는다 — な 를 칠 수 있어야 한다
    await place(page, 'こき', 1)
    await press(page, 'n', 'a')
    await expectField(page, 'こな|き')
    await place(page, 'こき', 1)
    await press(page, 'n', 'n')
    await expectField(page, 'こん|き')
  })

  test('치다 만 로마자도 커서 앞에서 지워진다', async ({ page }) => {
    await place(page, 'こき', 1)
    await press(page, 'k', 'y', '지우기')
    await expectField(page, 'こk|き')
    await press(page, 'a')
    await expectField(page, 'こか|き')
  })

  test('고른 부분은 친 글자로 바뀐다', async ({ page }) => {
    await place(page, 'こうき', 1, 2)
    await press(page, 'k', 'a')
    await expectField(page, 'こか|き')
  })

  test('한자도 커서 자리에서 지워지고 그대로 찾는다', async ({ page }) => {
    await place(page, '交通渉', 2)
    await press(page, '지우기')
    await expectField(page, '交|渉')
    await expect(page.locator('.hit-group .section-title').first()).toContainText('こうしょう')
  })

  test('맨 뒤에서는 전처럼 치고 지운다', async ({ page }) => {
    await press(page, 'k', 'o', 'u', 'k', 'i')
    await expectField(page, 'こうき|')
    await press(page, '지우기')
    await expectField(page, 'こう|')
  })
})

// PC 와 「기기 키보드」 설정이 타는 길 — 자판 버튼 없이 입력창이 직접 글자를 받는다
test.describe('키보드', () => {
  test.beforeEach(async ({ page }) => {
    await openSearch(page)
    await expect(page.locator('.keypad')).toHaveCount(0)
  })

  test('중간에 친 로마자가 가나로 바뀌어도 커서가 맨 뒤로 튀지 않는다', async ({ page }) => {
    await place(page, 'こき', 1)
    await page.keyboard.type('kakyu')
    await expectField(page, 'こかきゅ|き')
    await place(page, 'こき', 1)
    await page.keyboard.type('nakka')
    await expectField(page, 'こなっか|き')
  })

  test('지우기는 커서와 고른 부분을 따르고, 누르고 있으면 커서 앞으로 이어 지운다', async ({ page }) => {
    await place(page, 'こうしょう', 1, 3)
    await page.keyboard.press('Backspace')
    await expectField(page, 'こ|ょう')

    await place(page, 'こうしょう', 4)
    // 누르고 있는 키는 keydown 이 되풀이해서 온다
    for (let i = 0; i < 3; i++) await page.keyboard.down('Backspace')
    await page.keyboard.up('Backspace')
    await expectField(page, 'こ|う')
  })
})
