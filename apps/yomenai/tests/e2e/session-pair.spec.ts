// 세션 중간 쉬어 가는 짝 카드 (PLAN §11 S4, 2026-12-25) — 한 한자를 다르게 읽는 풀어 본 말을 가려 두고 눌러서 본다.
// 입력·채점·기록 없음, 한 탭 건너뛰기, 진행 분모 그대로.
//
// 짝은 「이미 풀어 본 말」로만 만든다. 기록이 없는 새 기기에서는 재료가 없으므로, 같은 한자를 다르게 읽는
// 동형동의(교정 모드 → 읽기 한 장) 넷을 방금(1분 전) 맞힌 것으로 심어 「예전에 푼 표현」(`learned`) 재료로 쓴다.
// 사전이 다시 빌드돼 이 넷이 조건을 잃으면 이 파일이 먼저 깨진다.
import { expect, test, type Page } from '@playwright/test'

test.setTimeout(180_000)

/** 工作(作 さく)·操作(作 さ)·長年(長 なが)·最長(長 ちょう) — category 1, 같은 한자를 다르게 읽는다 */
const PAIR_IDS = ['1278100', '1400050', '1430100', '1657760']

async function ready(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('yomenai:diagnosticDone', '1')
      localStorage.setItem('yomenai:welcomeSeen', '1')
    } catch {
      /* private mode */
    }
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: '세션 시작' })).toBeEnabled({ timeout: 20_000 })
}

async function putEvents(page: Page, events: Record<string, unknown>[]): Promise<void> {
  await page.evaluate(
    (events) =>
      new Promise<void>((res, rej) => {
        const req = indexedDB.open('yomenai')
        req.onsuccess = () => {
          const tx = req.result.transaction('events', 'readwrite')
          for (const e of events) tx.objectStore('events').put(e)
          tx.oncomplete = () => res()
          tx.onerror = () => rej(new Error('심기 실패'))
        }
        req.onerror = () => rej(new Error('DB 열기 실패'))
      }),
    events,
  )
}

/**
 * 1분 전에 맞힌 읽기 — 기한 전이라 세션에는 안 나오고 짝 재료(`learned`)가 된다.
 * 한 시간 전으로 심으면 첫 정답 뒤 짧은 학습 간격이 이미 지나 세션 카드로 나오고, 짝 카드 뒤에 남으면
 * 재료에서 빠져 세 번에 한 번꼴로 짝이 안 섰다 (2026-12-25, 세션 150개로 확인)
 */
function learnedRows(ids: string[]) {
  return ids.map((idiomId, i) => ({
    id: `pair-learned-${i}`, userId: 'local', deviceId: 'e2e', at: Date.now() - 60_000 - i,
    idiomId, cardType: 'reading', mistakeType: null, deletedAt: null,
    type: 'review', grade: 3, answer: 'x', expected: 'x', correct: true, elapsedMs: 1000,
  }))
}

async function startNormal(page: Page): Promise<void> {
  await ready(page)
  await putEvents(page, learnedRows(PAIR_IDS))
  await page.reload()
  await page.getByRole('button', { name: '세션 시작', exact: true }).click()
  await expect(page.locator('.study-bar')).toBeVisible({ timeout: 15_000 })
}

/** 이 세션에서 쌓인 이벤트 — 심은 기록(`deviceId: 'e2e'`)은 뺀다 */
async function sessionEvents(page: Page): Promise<{ type: string; idiomId: string; on?: boolean; list?: string }[]> {
  return page.evaluate(
    () =>
      new Promise<{ type: string; idiomId: string; on?: boolean; list?: string }[]>((res) => {
        const req = indexedDB.open('yomenai')
        req.onsuccess = () => {
          const all = req.result.transaction('events', 'readonly').objectStore('events').getAll()
          all.onsuccess = () =>
            res(
              (all.result as { type: string; deviceId: string; idiomId: string; at: number }[])
                .filter((e) => e.deviceId !== 'e2e')
                .sort((a, b) => a.at - b.at),
            )
          all.onerror = () => res([])
        }
        req.onerror = () => res([])
      }),
  )
}
const reviewCount = async (page: Page) => (await sessionEvents(page)).filter((e) => e.type === 'review').length
const starEvents = async (page: Page) => (await sessionEvents(page)).filter((e) => e.type === 'star')

async function clickIfVisible(page: Page, name: string): Promise<boolean> {
  const btn = page.getByRole('button', { name, exact: true })
  if (await btn.isVisible().catch(() => false)) {
    await btn.click().catch(() => {})
    return true
  }
  return false
}

type Step = 'done' | 'pair' | 'graded' | 'moved' | 'idle'

/** 지금 화면에서 한 걸음. 채점 카드를 하나 끝냈으면 `graded` — 이벤트 한 줄이 생긴다 */
async function step(page: Page): Promise<Step> {
  if (await page.getByText('세션 완료').isVisible().catch(() => false)) return 'done'
  if (await page.locator('.pair-card').isVisible().catch(() => false)) return 'pair'
  if (await page.locator('.card.feedback').isVisible().catch(() => false)) {
    return (await clickIfVisible(page, '다음')) ? 'graded' : 'idle'
  }
  if (await clickIfVisible(page, '봤어요')) return 'moved'
  if (await clickIfVisible(page, '알고 있었다')) return 'moved'
  const input = page.locator('.kana-input')
  if (await input.isVisible().catch(() => false)) {
    await input.fill('tadashii')
    await input.press('Enter')
    return 'moved'
  }
  if (await clickIfVisible(page, '뜻 보기')) return 'moved'
  if (await clickIfVisible(page, '알았어요')) return 'graded'
  await page.waitForTimeout(30)
  return 'idle'
}

/** 짝 카드가 설 때까지 진행한다. 지금까지 끝낸 채점 카드 수를 돌려준다 */
async function toPair(page: Page): Promise<number> {
  let graded = 0
  for (let i = 0; i < 300; i++) {
    const s = await step(page)
    if (s === 'pair') return graded
    if (s === 'graded') graded++
    if (s === 'done') throw new Error('짝 카드가 서지 않고 세션이 끝났다')
  }
  throw new Error('짝 카드를 못 만났다')
}

/** 짝 카드 뒤 세션이 끝날 때까지 진행한다. 끝낸 채점 카드 수를 돌려준다 */
async function toEnd(page: Page): Promise<number> {
  let graded = 0
  for (let i = 0; i < 300; i++) {
    const s = await step(page)
    if (s === 'pair') throw new Error('짝 카드가 두 번 섰다')
    if (s === 'graded') graded++
    if (s === 'done') return graded
  }
  throw new Error('세션이 안 끝났다')
}

const countText = (page: Page) => page.locator('.study-bar .count').innerText()
const parseCount = (t: string) => {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(t)
  if (!m) throw new Error(`진행 표시를 못 읽었다: ${t}`)
  return { index: Number(m[1]), total: Number(m[2]) }
}
const overflow = (page: Page) =>
  page.locator('.pair-card .card-body').evaluate((e) => e.scrollHeight - e.clientHeight)

test('보통 세션 중간에 짝 카드가 서고, 진행 분모는 설정 장수(20) 그대로다 — 이벤트는 한 줄도 안 남는다', async ({ page }) => {
  await startNormal(page)
  expect(parseCount(await countText(page))).toEqual({ index: 0, total: 20 })

  const before = await toPair(page)
  const at = parseCount(await countText(page))
  // 채점 카드 19장 + 짝 카드 한 칸 = 20. 절반쯤에서 선다
  expect(at.total).toBe(20)
  expect(at.index).toBe(before)
  expect(at.index).toBeGreaterThanOrEqual(7)
  expect(at.index).toBeLessThanOrEqual(13)
  // 「절반 왔어요 · 정답 N」 은 안 뜬다 — 점수 없는 화면에 점수가 뜬다
  await expect(page.locator('.mid-note')).toHaveCount(0)

  // 읽기 보기 → 계속. 지나면 칸이 하나 늘어 있다
  await page.getByRole('button', { name: '읽기 보기', exact: true }).click()
  await page.getByRole('button', { name: '계속', exact: true }).click()
  await expect(page.locator('.pair-card')).toHaveCount(0)
  await expect.poll(async () => parseCount(await countText(page))).toEqual({ index: at.index + 1, total: 20 })

  const after = await toEnd(page)
  expect(before + after).toBe(19)
  await expect.poll(() => reviewCount(page)).toBe(19)
})

test('한 한자를 다르게 읽는 말이 줄마다 나오고, 읽기는 가렸다가 「읽기 보기」로 드러난다', async ({ page }) => {
  // iPhone SE + Safari 툴바로 줄어든 높이 — 열기 전후 어느 쪽도 카드 안에서 스크롤이 생기지 않는다
  await page.setViewportSize({ width: 375, height: 553 })
  await startNormal(page)
  await toPair(page)

  const kanji = await page.locator('.pair-kanji').innerText()
  const words = await page.locator('.pair-word').allInnerTexts()
  expect(words.length).toBeGreaterThanOrEqual(2)
  expect(words.length).toBeLessThanOrEqual(3)
  for (const w of words) expect(w).toContain(kanji)
  // 겹친 한자는 줄마다 하나씩 짚는다
  await expect(page.locator('.pair-k')).toHaveCount(words.length)

  // 사전에서 각 말의 그 한자 읽기가 서로 다른지 본다 — 짝은 읽기가 갈리는 말끼리다
  const bases = await page.evaluate(
    async ([kanji, words]) => {
      const d = (await (await fetch('/dict/base.json')).json()) as { idioms: { headword: string; pairIds: string[] }[] }
      return words.map((w) => {
        const it = d.idioms.find((i) => i.headword === w)
        const pid = it?.pairIds.find((p) => p.startsWith(`${kanji}:`))
        return pid?.split(':').slice(1).join(':') ?? null
      })
    },
    [kanji, words] as const,
  )
  expect(bases).not.toContain(null)
  expect(new Set(bases).size).toBe(words.length)

  // 열기 전: 읽기는 자리만 지키고 안 보인다
  for (const r of await page.locator('.pair-reading').all()) await expect(r).toBeHidden()
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  const heightBefore = (await page.locator('.pair-rows').boundingBox())!.height

  await page.getByRole('button', { name: '읽기 보기', exact: true }).click()
  for (const r of await page.locator('.pair-reading').all()) await expect(r).toBeVisible()
  // 줄마다 그 한자의 읽기가 「漢=よみ」 꼴로 붙는다
  const baseTexts = await page.locator('.pair-base').allInnerTexts()
  expect(baseTexts.every((t) => t.startsWith(`${kanji}=`))).toBe(true)
  // 열어도 줄 높이는 그대로고 넘침이 없다
  expect((await page.locator('.pair-rows').boundingBox())!.height).toBe(heightBefore)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  await expect(page.getByRole('button', { name: '계속', exact: true })).toBeVisible()
})

test('Enter 는 처음엔 열고, 연 뒤엔 계속이다', async ({ page }) => {
  await startNormal(page)
  await toPair(page)
  await page.keyboard.press('Enter')
  await expect(page.locator('.pair-reading').first()).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('.pair-card')).toHaveCount(0)
})

test('연 뒤 줄을 누르면 「퀴즈」 묶음에 담기고 ★, 다시 누르면 빠진다 — 열기 전 누르기는 열기일 뿐이다', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 })
  await startNormal(page)
  await toPair(page)

  // 열기 전: ☆ 도 안내도 없고, 줄을 누르면 담기지 않고 열린다
  await expect(page.locator('.pair-star')).toHaveCount(0)
  await expect(page.locator('.pair-hint')).toBeHidden()
  // 짝 카드 앞의 소개 카드가 남긴 기록(`meaningKnown`)은 짝 카드 몫이 아니다
  const others0 = (await sessionEvents(page)).filter((e) => e.type !== 'star').length
  const stars0 = (await starEvents(page)).length
  const row = page.locator('.pair-row').first()
  await row.click()
  await expect(page.locator('.pair-reading').first()).toBeVisible()
  expect((await starEvents(page)).length).toBe(stars0)
  await expect(page.locator('.pair-hint')).toBeVisible()
  const rows = await page.locator('.pair-row').count()
  await expect(page.locator('.pair-star.is-off')).toHaveCount(rows)

  // 담기
  await row.click()
  await expect(row.locator('.pair-star:not(.is-off)')).toHaveCount(1)
  await expect(row).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await starEvents(page)).length).toBe(stars0 + 1)
  const added = (await starEvents(page)).at(-1)!
  expect(added.on).toBe(true)
  expect(added.list).toBe('퀴즈')
  expect(await overflow(page)).toBeLessThanOrEqual(0)

  // 빼기 — 마지막 이벤트가 이긴다
  await row.click()
  await expect(row.locator('.pair-star.is-off')).toHaveCount(1)
  await expect.poll(async () => (await starEvents(page)).length).toBe(stars0 + 2)
  const removed = (await starEvents(page)).at(-1)!
  expect(removed.on).toBe(false)
  expect(removed.idiomId).toBe(added.idiomId)

  // 담기·빼기 말고는 아무것도 안 남는다 — 채점 이벤트가 늘지 않는다
  expect((await sessionEvents(page)).filter((e) => e.type !== 'star')).toHaveLength(others0)
  expect(await page.evaluate(() => localStorage.getItem('yomenai.quizStarHint'))).toBe('1')
})

test('안내를 본 기기의 짝 카드에는 안내 줄이 없다', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('yomenai.quizStarHint', '1')
    } catch {
      /* private mode */
    }
  })
  await startNormal(page)
  await toPair(page)
  await page.getByRole('button', { name: '읽기 보기', exact: true }).click()
  await expect(page.locator('.pair-hint')).toHaveCount(0)
})

test('건너뛰기 한 탭이면 다음 카드로 간다 — 이벤트도 없다', async ({ page }) => {
  await startNormal(page)
  const done = await toPair(page)
  const before = (await sessionEvents(page)).length
  const at = parseCount(await countText(page))

  await page.getByRole('button', { name: '건너뛰기', exact: true }).click()
  await expect(page.locator('.pair-card')).toHaveCount(0)
  await expect.poll(async () => parseCount(await countText(page))).toEqual({ index: at.index + 1, total: 20 })
  expect((await sessionEvents(page)).length).toBe(before)

  const rest = await toEnd(page)
  expect(done + rest).toBe(19)
})

test('짝 카드에는 포커스된 입력창이 없고, 뒤 읽기 카드는 입력창 포커스가 돌아온다', async ({ page }) => {
  await startNormal(page)
  await toPair(page)
  await expect(page.locator('.kana-input')).toHaveCount(0)
  await expect(page.locator('input:focus, textarea:focus')).toHaveCount(0)

  await page.getByRole('button', { name: '건너뛰기', exact: true }).click()
  const input = page.locator('.kana-input')
  if (await input.isVisible().catch(() => false)) await expect(input).toBeFocused()
  else await expect(page.locator('.card')).toBeVisible()
})

test('짝 카드의 일본어 요소에는 lang="ja" 가 붙고 일본어 폰트 스택을 쓴다', async ({ page }) => {
  await startNormal(page)
  await toPair(page)
  await page.getByRole('button', { name: '읽기 보기', exact: true }).click()

  const scan = await page.evaluate(() => {
    const JA = /[々〆ー぀-ヿ㐀-䶿一-鿿]/
    const stray: string[] = []
    let seen = 0
    const card = document.querySelector('.pair-card')!
    const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
      const text = (n.textContent ?? '').trim()
      if (text === '' || !JA.test(text)) continue
      seen++
      if (n.parentElement?.closest('[lang="ja"]') === null) stray.push(text)
    }
    const fonts = [...card.querySelectorAll('[lang="ja"]')].map((e) => getComputedStyle(e).fontFamily)
    return { seen, stray, fonts }
  })
  // 한자 1 + 말 2~3 + 읽기 2~3
  expect(scan.seen).toBeGreaterThanOrEqual(5)
  expect(scan.stray).toEqual([])
  for (const f of scan.fonts) expect(f).toContain('Noto Sans JP')
})

/**
 * 줄마다 왼쪽·오른쪽 끝이 카드 본문 안에 드는지, 읽기·★ 가 그 줄 안에 드는지 잰다.
 * 2026-12-27 아이폰(375px)에서 後生大事 줄의 오른쪽이 카드 밖으로 나가 잘렸다 — 가린 읽기도 자리를 차지해
 * 열이 줄 내용만큼 넓어졌다. 줄 자신은 넘치지 않으니(scrollWidth) 위치로 재야 잡힌다
 */
async function rowsOutside(page: Page): Promise<string[]> {
  return page.locator('.pair-card .card-body').evaluate((body) => {
    const b = body.getBoundingClientRect()
    const out: string[] = []
    if (body.scrollWidth > body.clientWidth + 0.5) out.push(`본문 가로 넘침 ${body.scrollWidth} > ${body.clientWidth}`)
    body.querySelectorAll<HTMLElement>('.pair-row').forEach((row, i) => {
      const r = row.getBoundingClientRect()
      if (r.left < b.left - 0.5 || r.right > b.right + 0.5) out.push(`줄 ${i} ${r.left}~${r.right} / 본문 ${b.left}~${b.right}`)
      for (const sel of ['.pair-word', '.pair-reading', '.pair-star']) {
        const el = row.querySelector<HTMLElement>(sel)
        if (el === null) continue
        const e = el.getBoundingClientRect()
        if (e.left < r.left - 0.5 || e.right > r.right + 0.5) out.push(`줄 ${i} ${sel} ${e.left}~${e.right} / 줄 ${r.left}~${r.right}`)
      }
    })
    return out
  })
}

for (const width of [320, 375]) {
  test(`좁은 화면(${width}px)에서 긴 말과 읽기도 줄과 카드 안에 든다 — 열기 전후 줄 높이는 같다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 553 })
    await startNormal(page)
    await toPair(page)
    // 어떤 짝이 서든 같은 조건으로 재려고, 앞 두 줄을 사전에서 가장 긴 축에 드는 말로 바꿔 쓴다.
    // 읽기를 여닫는 것은 클래스만 바꿔 React 가 이 글자를 되돌리지 않는다
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll<HTMLElement>('.pair-card .pair-row')]
      const fill = [
        { word: '一卵性双生児', reading: 'いちらんせいそうせいじ', base: '生=せい' },
        { word: '後生大事', reading: 'ごしょうだいじ', base: '生=しょう' },
      ]
      fill.forEach((f, i) => {
        const row = rows[i]
        if (row === undefined) return
        row.querySelector('.pair-word')!.textContent = f.word
        row.querySelector('.pair-reading > [lang="ja"]:not(.pair-base)')!.textContent = f.reading
        row.querySelector('.pair-base')!.textContent = f.base
      })
    })
    const heights = () => page.locator('.pair-row').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)))

    expect(await rowsOutside(page)).toEqual([])
    const before = await heights()

    await page.getByRole('button', { name: '읽기 보기', exact: true }).click()
    await expect(page.locator('.pair-reading').first()).toBeVisible()
    expect(await rowsOutside(page)).toEqual([])
    expect(await heights()).toEqual(before)

    // ★ 가 붙은 상태까지 본다
    await page.locator('.pair-row').first().click()
    await expect(page.locator('.pair-row').first().locator('.pair-star:not(.is-off)')).toHaveCount(1)
    expect(await rowsOutside(page)).toEqual([])
    expect(await overflow(page)).toBeLessThanOrEqual(0)
  })
}

test('건너뛰기 칩은 모양보다 넓은 영역(44px 높이)이 눌린다', async ({ page }) => {
  await startNormal(page)
  await toPair(page)
  const skip = page.getByRole('button', { name: '건너뛰기', exact: true })
  const sb = (await skip.boundingBox())!
  await page.mouse.click(sb.x + sb.width / 2, sb.y + sb.height + 7)
  await expect(page.locator('.pair-card')).toHaveCount(0)
})

/** 방금 틀린 기록 — 재대결 후보가 되고, 기한 전이라 보통 세션 자리 규칙이 그대로 걸린다 */
function wrongRows(ids: string[], prefix: string) {
  return ids.map((idiomId, i) => ({
    id: `${prefix}-${i}`, userId: 'local', deviceId: 'e2e', at: Date.now() - 5000 - i,
    idiomId, cardType: 'reading', mistakeType: 'ONYOMI_CHOICE', deletedAt: null,
    type: 'review', grade: 1, answer: 'あ', expected: 'い', correct: false, elapsedMs: 1000,
  }))
}

test('재대결 세션에는 짝 카드가 없다', async ({ page }) => {
  await ready(page)
  await putEvents(page, wrongRows(PAIR_IDS, 'pair-wrong'))
  await page.reload()
  await page.getByRole('button', { name: /재도전/ }).click()
  await expect(page.locator('.study-bar')).toBeVisible({ timeout: 15_000 })

  let ended = false
  for (let i = 0; i < 200; i++) {
    const s = await step(page)
    expect(s, '재대결에 짝 카드가 섰다').not.toBe('pair')
    if (s === 'done') {
      ended = true
      break
    }
  }
  expect(ended).toBe(true)
})

/** 大 だい·たい 를 쓰는 숙어 — 대조 세션이 이것들로 차면 게이트(`kind !== 'normal'`)가 빠질 때 짝 카드가 선다 */
const DAI_IDS = [
  '1178290', '1196250', '1236450', '1414470', '1414480', '1413150', '1413170', '1413180', '1413200', '1413480',
  '1413650', '1413880', '1413920', '1413980', '1414100', '1414140', '1414250', '1581510', '1661030', '1785700',
  '1785860', '1786210', '1787180',
]

test('집중(대조) 세션에는 짝 카드가 없다', async ({ page }) => {
  await ready(page)
  const padding = await page.evaluate(async () => {
    const dict = (await (await fetch('/dict/base.json')).json()) as {
      idioms: { id: string; pairIds: string[] }[]
    }
    return dict.idioms.filter((i) => i.pairIds.includes('人:on:じん')).slice(0, 12).map((i) => i.id)
  })
  expect(padding).toHaveLength(12)
  await putEvents(page, wrongRows([...DAI_IDS, ...padding], 'pair-focus'))

  await page.reload()
  await page.getByRole('button', { name: '리포트', exact: true }).click()
  await expect(page.locator('.report .rx-list')).toBeVisible({ timeout: 20_000 })
  const rx = page.locator('.rx-list > li').filter({
    has: page.getByRole('button', { name: '두 음독을 갈라 풀기' }),
  })
  await rx.filter({ hasText: '大' }).getByRole('button', { name: '두 음독을 갈라 풀기' }).click()
  await expect(page.locator('.study-bar')).toBeVisible({ timeout: 15_000 })

  let ended = false
  for (let i = 0; i < 200; i++) {
    const s = await step(page)
    expect(s, '집중 세션에 짝 카드가 섰다').not.toBe('pair')
    if (s === 'done') {
      ended = true
      break
    }
  }
  expect(ended).toBe(true)
})
