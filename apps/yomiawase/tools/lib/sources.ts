// 두 앱의 사전 파일을 읽는다. 사본을 두지 않아 사전이 바뀌면 다음 빌드에 그대로 따라온다
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { KanjiMap, PairIndex } from '../../src/types.ts'
import { buildMap, buildRareIndex, type RawCard, type RawIdiom, type RawLinks, type RawPairs } from './map.ts'

/** 앱 폴더를 넘긴다. vite 가 설정을 한 파일로 묶으면 이 파일의 위치를 믿을 수 없다 */
export function readSources(root: string) {
  const read = <T>(...path: string[]) => JSON.parse(readFileSync(join(root, ...path), 'utf8')) as T
  const yomenai = ['..', 'yomenai', 'public', 'dict']
  return {
    base: read<{ idioms: RawIdiom[] }>(...yomenai, 'base.json').idioms,
    band4: () => read<{ idioms: RawIdiom[] }>(...yomenai, 'band4.json').idioms,
    pairs: read<{ pairs: RawPairs }>(...yomenai, 'pairs.json').pairs,
    cards: read<{ cards: RawCard[] }>('..', 'yomikae', 'public', 'dict', 'words.json').cards,
    links: read<RawLinks>('data', 'links.json'),
  }
}

export function loadMap(root: string): { map: KanjiMap; rare: () => PairIndex } {
  const s = readSources(root)
  const map = buildMap(s.base, s.pairs, s.cards, s.links)
  return { map, rare: () => buildRareIndex(s.band4(), map.index) }
}
