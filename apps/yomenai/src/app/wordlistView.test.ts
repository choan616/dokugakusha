// 단어장 보기·볼 묶음 기억 검증 — 기본값·저장·깨진 값·저장소가 막힌 경우, 메모를 지키는 규칙
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  loadWordlistFilter,
  loadWordlistView,
  memoAfter,
  saveWordlistFilter,
  saveWordlistView,
} from './wordlistView.ts'

function stubStorage(): Map<string, string> {
  const map = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  })
  return map
}

describe('wordlistView', () => {
  beforeEach(() => void stubStorage())
  afterEach(() => vi.unstubAllGlobals())

  it('저장한 적이 없으면 리스트다', () => {
    expect(loadWordlistView()).toBe('list')
  })

  it('카드로 저장하면 다음에도 카드고, 리스트로 돌리면 기본으로 돌아간다', () => {
    saveWordlistView('card')
    expect(loadWordlistView()).toBe('card')
    saveWordlistView('list')
    expect(loadWordlistView()).toBe('list')
  })

  it('깨진 값은 리스트로 읽는다', () => {
    localStorage.setItem('yomenai:wordlistView', 'grid')
    expect(loadWordlistView()).toBe('list')
  })

  it('저장소가 막혀도 던지지 않는다', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    })
    expect(loadWordlistView()).toBe('list')
    expect(() => saveWordlistView('card')).not.toThrow()
    expect(loadWordlistFilter()).toBeNull()
    expect(() => saveWordlistFilter('소설 A')).not.toThrow()
  })
})

describe('볼 묶음', () => {
  beforeEach(() => void stubStorage())
  afterEach(() => vi.unstubAllGlobals())

  it('고른 적이 없으면 전체고, 고른 묶음은 기억하며, 전체로 돌리면 지운다', () => {
    expect(loadWordlistFilter()).toBeNull()
    saveWordlistFilter('소설 A')
    expect(loadWordlistFilter()).toBe('소설 A')
    saveWordlistFilter(null)
    expect(loadWordlistFilter()).toBeNull()
  })

  it('볼 묶음을 골라도 지금 담는 묶음은 안 바뀐다', () => {
    localStorage.setItem('yomenai:wordlistCurrent', '소설 B')
    saveWordlistFilter('소설 A')
    expect(localStorage.getItem('yomenai:wordlistCurrent')).toBe('소설 B')
  })
})

describe('memoAfter', () => {
  it('메모를 안 건드린 쓰기(묶음 옮기기)는 있던 메모를 지킨다', () => {
    expect(memoAfter('3장 첫 문단', undefined)).toBe('3장 첫 문단')
    expect(memoAfter(undefined, undefined)).toBeUndefined()
  })

  it('고친 메모는 다듬어 쓰고, 비우면 없앤다', () => {
    expect(memoAfter('옛 메모', ' 새 메모 ')).toBe('새 메모')
    expect(memoAfter('옛 메모', '  ')).toBeUndefined()
  })
})
