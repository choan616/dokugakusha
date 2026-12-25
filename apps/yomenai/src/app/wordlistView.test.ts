// 단어장 보기 기억 검증 — 기본값·저장·깨진 값·저장소가 막힌 경우
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadWordlistView, memoAfter, saveWordlistView } from './wordlistView.ts'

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
