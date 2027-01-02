// 앱 아이콘의 SVG 를 만드는 스크립트 — 요메나이 아이콘의 読 를 む 로, 물방울을 자주색으로 바꾼다. PNG 는 이 SVG 를 브라우저로 그려 만든다
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { create, type Font } from 'fontkit'

const ROOT = join(import.meta.dirname, '..')
const YOMENAI = join(ROOT, '..', 'yomenai', 'public', 'icons', 'svg')
const OUT = join(ROOT, 'public')
/** 요메나이의 물방울이 강조색을 밝게 올린 것이듯, 꼬리의 자주색을 밝게 올렸다 */
const DROP = '#D0598D'
const INK = '#1B1F3B'

const font = create(readFileSync(join(ROOT, 'data', 'raw', 'fonts', 'MPLUSRounded1c-Black.ttf'))) as Font

/** 글자 하나를 가운데 (cx, cy), 긴 변 size 로 그린 path */
function glyph(ch: string, cx: number, cy: number, size: number): string {
  const { path } = font.layout(ch).glyphs[0]
  const { minX, maxX, minY, maxY } = path.bbox
  const k = size / Math.max(maxX - minX, maxY - minY)
  return `<path transform="translate(${(cx - (k * (minX + maxX)) / 2).toFixed(2)} ${(cy + (k * (minY + maxY)) / 2).toFixed(2)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})" d="${path.toSVG()}" fill="${INK}"/>`
}

/** 바탕, 글자, 물방울 순서로 놓인 요메나이의 SVG 를 가른다 */
function layers(file: string) {
  const m = /^(<svg.*?<\/g>)(<path.*?\/>)(<path.*?\/>)<\/svg>\s*$/s.exec(readFileSync(join(YOMENAI, file), 'utf8'))
  if (!m) throw new Error(`${file} 의 짜임이 달라졌다`)
  return { ground: m[1], drop: m[3].replace(/fill="[^"]*"/, `fill="${DROP}"`) }
}

const save = (path: string, svg: string) => {
  writeFileSync(join(OUT, path), `${svg}\n`)
  console.log(`${path} ${svg.length}바이트`)
}

const mark = glyph('む', 55, 65, 68)
const round = layers('icon.svg')
const square = layers('apple-touch-icon.svg')
save('icons/icon.svg', `${round.ground}${mark}${round.drop}</svg>`)
save('icons/icon-square.svg', `${square.ground}${mark}${square.drop}</svg>`)
// 안드로이드가 둥글게 잘라도 물방울이 남도록 가운데로 모은다
save('icons/icon-maskable.svg', `${square.ground}<g transform="translate(60 60) scale(0.76) translate(-60 -60)">${mark}${square.drop}</g></svg>`)
// 탭에서는 글자가 뭉개져 요메나이처럼 물방울만 쓴다
save('favicon.svg', readFileSync(join(YOMENAI, 'favicon.svg'), 'utf8').trim().replace(/#4CB1F0/i, DROP))
