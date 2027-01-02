// 학습 기록을 두는 IndexedDB. 표의 모양은 요메나이(src/db/schema.ts)와 같다
import Dexie, { type Table } from 'dexie'
import type { ReviewEvent } from './events.ts'

class YomikaeDB extends Dexie {
  declare events: Table<ReviewEvent, [string, string]>

  constructor() {
    super('yomikae')
    // IndexedDB 는 기본 키를 나중에 바꿀 수 없다. 요메나이의 v1 을 그대로 쓴다
    this.version(1).stores({
      events: '[userId+id], [userId+at], [userId+idiomId+cardType], [userId+deviceId+at], deletedAt',
    })
  }
}

export const db = new YomikaeDB()
