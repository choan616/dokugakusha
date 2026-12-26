// 세션 완료 콘페티 — 전부 맞힌 세션과 연속 학습 기념일에만 한 번. 버튼을 안 막고 「동작 줄이기」면 안 그린다 (2026-12-26)
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

test.setTimeout(180_000)

/** 표기 → 읽기. 어떤 카드가 나와도 맞히려고 사전에서 바로 찾는다 */
const base = JSON.parse(readFileSync(new URL('../../public/dict/base.json', import.meta.url), 'utf8')) as {
  idioms: { headword: string; reading: string }[]
}
const READING = new Map(base.idioms.map((i) => [i.headword, i.reading]))

/** 5장 세션으로 줄여 연다. `days` 는 어제부터 거꾸로 이어진 학습일 수(하루 3장) */
async function ready(page: Page, days = 0): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('yomenai:diagnosticDone', '1')
    localStorage.setItem('yomenai:welcomeSeen', '1')
    localStorage.setItem('yomenai:settings', JSON.stringify({ sessionLimit: 5 }))
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: '세션 시작' })).toBeEnabled({ timeout: 20_000 })
  if (days === 0) return
  await page.evaluate(
    (days) =>
      new Promise<void>((res, rej) => {
        const req = indexedDB.open('yomenai')
        req.onsuccess = () => {
          const tx = req.result.transaction('events', 'readwrite')
          for (let d = 1; d <= days; d++) {
            const at = new Date()
            at.setDate(at.getDate() - d)
            at.setHours(12, 0, 0, 0)
            for (let i = 0; i < 3; i++) {
              tx.objectStore('events').put({
                id: `confetti-${d}-${i}`, userId: 'local', deviceId: 'e2e', at: at.getTime() + i,
                idiomId: '1000220', cardType: 'reading', mistakeType: null, deletedAt: null,
                type: 'review', grade: 3, answer: 'x', expected: 'x', correct: true, elapsedMs: 1000,
              })
            }
          }
          tx.oncomplete = () => res()
          tx.onerror = () => rej(new Error('심기 실패'))
        }
        req.onerror = () => rej(new Error('DB 열기 실패'))
      }),
    days,
  )
  await page.reload()
}

async function clickIfVisible(page: Page, name: string): Promise<boolean> {
  const btn = page.getByRole('button', { name, exact: true })
  if (!(await btn.isVisible().catch(() => false))) return false
  await btn.click().catch(() => {})
  return true
}

/** 세션을 끝까지 푼다. `right` 면 전부 맞히고, 아니면 읽기를 전부 틀린다 */
async function play(page: Page, right: boolean): Promise<void> {
  await page.getByRole('button', { name: '세션 시작', exact: true }).click()
  await expect(page.locator('.study-bar')).toBeVisible({ timeout: 15_000 })
  for (let i = 0; i < 400; i++) {
    if (await page.getByText('세션 완료').isVisible().catch(() => false)) return
    if (await page.locator('.card.feedback').isVisible().catch(() => false)) {
      await clickIfVisible(page, '다음')
      continue
    }
    if (await clickIfVisible(page, '건너뛰기')) continue
    if (await clickIfVisible(page, '봤어요')) continue
    if (await clickIfVisible(page, '알고 있었다')) continue
    const input = page.locator('.kana-input')
    if (await input.isVisible().catch(() => false)) {
      const head = (await page.locator('.card .headword').first().innerText().catch(() => '')).trim()
      await input.fill(right ? (READING.get(head) ?? '') : 'nununu')
      await input.press('Enter')
      continue
    }
    if (await clickIfVisible(page, '뜻 보기')) continue
    if (await clickIfVisible(page, '알았어요')) continue
    await page.waitForTimeout(30)
  }
  throw new Error('세션이 끝나지 않았다')
}

/** 요약 계산이 끝나 도넛이 선 뒤라야 「안 떴다」를 말할 수 있다 */
async function summaryReady(page: Page): Promise<{ correct: number; total: number }> {
  await expect(page.locator('.summary-donut .donut-arc').first()).toBeAttached({ timeout: 15_000 })
  const [correct, total] = (await page.locator('.summary-num').innerText()).match(/\d+/g)!.map(Number)
  return { correct: correct!, total: total! }
}

test('전부 맞힌 세션 — 콘페티가 나오고, 나오는 동안에도 「홈으로」가 눌린다', async ({ page }) => {
  await ready(page)
  await play(page, true)
  const { correct, total } = await summaryReady(page)
  expect(total).toBeGreaterThanOrEqual(5)
  expect(correct).toBe(total)

  await expect(page.locator('.confetti')).toHaveAttribute('aria-hidden', 'true')
  const pieces = page.locator('.confetti i')
  await expect(pieces).toHaveCount(44)
  // 실제로 솟아 보이는 순간이 있다 — 도넛이 다 그려진 뒤다
  await expect
    .poll(() => pieces.evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity === '1').length), {
      intervals: [50],
    })
    .toBeGreaterThan(20)
  // 화면 밖으로 넘쳐 스크롤을 만들지 않는다
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.getByRole('button', { name: '홈으로', exact: true }).click()
  await expect(page.getByRole('button', { name: '세션 시작' })).toBeVisible()
})

test('틀린 카드가 있으면 안 나온다', async ({ page }) => {
  await ready(page)
  await play(page, false)
  const { correct, total } = await summaryReady(page)
  expect(correct).toBeLessThan(total)
  await expect(page.locator('.confetti')).toHaveCount(0)
})

test('1주 연속을 채운 세션 — 틀려도 나오고, 같은 날 다음 세션에서는 안 나온다', async ({ page }) => {
  await ready(page, 6)
  await play(page, false)
  const first = await summaryReady(page)
  expect(first.correct).toBeLessThan(first.total)
  await expect(page.locator('.summary-screen .week-line')).toHaveText('오늘로 1주 연속이에요')
  await expect(page.locator('.confetti i')).toHaveCount(44)

  await page.getByRole('button', { name: '홈으로', exact: true }).click()
  await play(page, false)
  const second = await summaryReady(page)
  expect(second.correct).toBeLessThan(second.total)
  await expect(page.locator('.confetti')).toHaveCount(0)
})

test('「동작 줄이기」면 전부 맞혀도 안 그린다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ready(page)
  await play(page, true)
  const { correct, total } = await summaryReady(page)
  expect(correct).toBe(total)
  await expect(page.locator('.confetti')).toHaveCount(0)
})
