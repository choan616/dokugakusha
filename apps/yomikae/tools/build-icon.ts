// 앱 아이콘의 원본 SVG 를 만드는 스크립트 — 위가 잘린 読 아래에 꼬리 む 가 매달린 모양. PNG 는 이 SVG 를 그려서 만든다
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { create, type Font } from 'fontkit'

const PUBLIC = join(import.meta.dirname, '..', 'public')
const font = create(readFileSync(join(PUBLIC, 'fonts', 'yomikae-mincho.woff2'))) as Font

/** 글자 하나를 가운데 x, 아래끝 y 에 맞춰 size 크기로 그린 path */
function glyph(ch: string, size: number, cx: number, bottom: number, fill: string): string {
  const g = font.layout(ch).glyphs[0]
  const k = size / font.unitsPerEm
  const { minX, maxX, minY } = g.path.bbox
  return `<path fill="${fill}" transform="translate(${(cx - ((minX + maxX) / 2) * k).toFixed(2)} ${(bottom + minY * k).toFixed(2)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})" d="${g.path.toSVG()}"/>`
}

const svg = `<!-- tools/build-icon.ts 가 만든다 -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#14201b"/>${glyph('読', 470, 256, 246, '#dde4dc')}${glyph('む', 236, 256, 462, '#f386b6')}</svg>
`
writeFileSync(join(PUBLIC, 'icons', 'icon.svg'), svg)
console.log(`icon.svg ${svg.length}바이트`)
