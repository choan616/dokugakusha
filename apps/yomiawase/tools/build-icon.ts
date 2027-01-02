// 앱 아이콘의 SVG 를 만드는 스크립트 — 요메나이 아이콘의 물방울 자리에 두 앱의 물방울을 겹친다. PNG 는 이 SVG 를 브라우저로 그려 만든다
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const YOMENAI = join(ROOT, '..', 'yomenai', 'public', 'icons', 'svg')
const OUT = join(ROOT, 'public')
/** 요메나이와 yomikae 의 물방울 색. 겹친 곳은 글자와 같은 먹색이다 */
const ON = '#4CB1F0'
const KUN = '#D0598D'
const BOTH = '#1B1F3B'
const DROP = 'M97 12 C97 12 85 29 85 38 A12 12 0 0 0 109 38 C109 29 97 12 97 12Z'

/** 나란히 겹친 물방울 둘. 겹친 자리는 한쪽으로 다른 쪽을 오려 만든다 */
function drops(left: number, right: number, y: number, size: number): string {
  const drop = (x: number, attrs = '') => `<path transform="translate(${x} ${y}) scale(${size}) translate(-97 -31)" d="${DROP}"${attrs}/>`
  const fill = (color: string) => ` fill="${color}"`
  return `${drop(left, fill(ON))}${drop(right, fill(KUN))}<clipPath id="both">${drop(left)}</clipPath><g clip-path="url(#both)">${drop(right, fill(BOTH))}</g>`
}

/** 바탕, 글자, 물방울 순서로 놓인 요메나이의 SVG 를 가른다 */
function layers(file: string) {
  const m = /^(<svg.*?<\/g>)(<path.*?\/>)(<path.*?\/>)<\/svg>\s*$/s.exec(readFileSync(join(YOMENAI, file), 'utf8'))
  if (!m) throw new Error(`${file} 의 짜임이 달라졌다`)
  // 물방울이 둘이라 글자를 왼쪽 아래로 조금 비킨다
  return { ground: m[1], mark: `<g transform="translate(-6 2.4)">${m[2]}</g>` }
}

const save = (path: string, svg: string) => {
  writeFileSync(join(OUT, path), `${svg}\n`)
  console.log(`${path} ${svg.length}바이트`)
}

mkdirSync(join(OUT, 'icons'), { recursive: true })
for (const [from, to] of [
  ['icon.svg', 'icons/icon.svg'],
  ['apple-touch-icon.svg', 'icons/icon-square.svg'],
]) {
  const { ground, mark } = layers(from)
  save(to, `${ground}${mark}${drops(88, 102, 29, 0.86)}</svg>`)
}
// 탭에서는 글자가 뭉개져 요메나이처럼 물방울만 쓴다
const favicon = readFileSync(join(YOMENAI, 'favicon.svg'), 'utf8')
save('favicon.svg', `${favicon.slice(0, favicon.indexOf('</g>') + 4)}${drops(47, 73, 62, 1.6)}</svg>`)
