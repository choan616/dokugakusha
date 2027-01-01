// 나중에 받는 파일(큰 사전·넓힌 사전·카메라 인식)이 한 번 받은 뒤 저장되고, 오프라인에서 쓰이는지 본다 (2027-01-01).
//
// 저장 규칙의 주소가 앱의 주소와 어긋나면 온라인에서는 멀쩡하고 오프라인에서만 깨진다.
// 그래서 **빌드한 앱**에서 네트워크를 끊고 다시 연다 (playwright.sw.config.ts).
import { expect, test, type Page } from '@playwright/test'

/** 앱을 열고 서비스 워커가 이 페이지를 맡을 때까지 기다린다 */
async function open(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('yomenai:diagnosticDone', '1')
    localStorage.setItem('yomenai:welcomeSeen', '1')
  })
  await page.goto('./')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
}

/** 네트워크를 끊고 다시 연다. 새로 열어야 메모리에 남은 사전이 아니라 저장된 파일을 쓴다 */
async function reopenOffline(page: Page): Promise<void> {
  await page.context().setOffline(true)
  await page.reload()
}

async function search(page: Page, word: string): Promise<void> {
  await page.locator('.tabbar').getByRole('button', { name: '찾기' }).click()
  await page.locator('.search-input').fill(word)
}

/** 저장소 `name` 에 든 파일 이름들 */
const stored = (page: Page, name: string): Promise<string[]> =>
  page.evaluate(async (n) => {
    const keys = await (await caches.open(n)).keys()
    return keys.map((r) => r.url.split('/').pop() ?? '').sort()
  }, name)

test('큰 사전은 한 번 받으면 저장되고 오프라인에서 찾아진다', async ({ page }) => {
  const hit = page.locator('.hit-group .r-main').filter({ hasText: '陰鬱' })
  await open(page)
  await search(page, 'いんうつ')
  await expect(hit).toBeVisible({ timeout: 60_000 })
  await expect.poll(() => stored(page, 'yomenai-dict-band4-v1')).toEqual(['band4.json'])

  await reopenOffline(page)
  await search(page, 'いんうつ')
  await expect(hit).toBeVisible({ timeout: 60_000 })
})

test('넓힌 사전은 한 번 받으면 저장되고 오프라인에서 찾아진다', async ({ page }) => {
  const hit = page.locator('.hit-group.outside .rows > li').filter({ hasText: '爆轟' })
  await open(page)
  await search(page, '爆轟')
  await page.getByRole('button', { name: '학습 사전 밖에서 찾기' }).click({ timeout: 60_000 })
  await expect(hit).toBeVisible({ timeout: 60_000 })
  await expect.poll(() => stored(page, 'yomenai-dict-wide-v1')).toEqual(['wide.json'])

  // 한 번 받겠다고 한 기기에서는 다시 안 묻고 바로 찾는다
  await reopenOffline(page)
  await search(page, '爆轟')
  await expect(hit).toBeVisible({ timeout: 60_000 })
})

test('카메라 인식 파일은 한 번 받으면 저장되고 오프라인에서 읽는다', async ({ page }) => {
  /** 카메라로 한 번 찍고 인식이 끝날 때까지 기다린다. 가짜 카메라 무늬라 무엇을 읽었는지는 안 본다 */
  const shoot = async () => {
    await page.locator('.tabbar').getByRole('button', { name: '찾기' }).click()
    await page.getByRole('button', { name: '카메라로 찾기' }).click()
    await page.waitForFunction(
      () => (document.querySelector<HTMLVideoElement>('.cam-stage video')?.videoWidth ?? 0) > 100,
    )
    await page.getByRole('button', { name: '네모 안을 읽기' }).click()
    // 읽기를 마치면 「사전에 없어요」를 말하거나 후보를 들고 찾기로 돌아간다. 파일을 못 받으면 둘 다 아니다
    await page.waitForFunction(
      () => {
        const cam = document.querySelector('.camera-find')
        return cam === null || (cam.querySelector('.cam-hint')?.textContent ?? '').includes('사전에 없어요')
      },
      null,
      { timeout: 60_000 },
    )
  }
  await open(page)
  await shoot()
  await expect
    .poll(() => stored(page, 'yomenai-ocr-v1'))
    .toEqual([
      'jpn.traineddata.gz',
      'jpn_vert.traineddata.gz',
      'tesseract-core-simd-lstm.wasm.js',
      'tesseract.esm.min.js',
      'worker.min.js',
    ])

  await reopenOffline(page)
  await shoot()
})

test('설치된 상태에서 안내서 주소는 안내서를 연다', async ({ page }) => {
  await open(page)
  await page.goto('guide.html')
  await expect(page.locator('.masthead')).toBeVisible()

  await reopenOffline(page)
  await expect(page.locator('.masthead')).toBeVisible()
})
