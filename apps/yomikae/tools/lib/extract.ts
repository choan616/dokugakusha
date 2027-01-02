// JMdict 항목에서 오쿠리가나 단어를 고르고, 꼬리에 따라 읽기가 갈리는 한자를 가르는 순수 함수 모음

/** jmdict-simplified 릴리스의 단어 항목 중 여기서 읽는 필드 */
export interface JmWord {
  id: string
  kanji: { common: boolean; text: string; tags: string[] }[]
  kana: { common: boolean; text: string; tags: string[]; appliesToKanji: string[] }[]
  sense: {
    partOfSpeech: string[]
    appliesToKanji: string[]
    misc: string[]
    gloss: { text: string }[]
    examples?: {
      source: { type: string; value: string }
      text: string
      sentences: { land?: string; lang?: string; text: string }[]
    }[]
  }[]
}

export type WordClass = 'verb' | 'adj-i' | 'adj-na' | 'adv'

export interface Example {
  /** Tatoeba 문장 번호 — 공개할 때 출처를 밝히는 데 쓴다 */
  tatoeba: string
  /** 문장 안에 나온 모양 (활용형) */
  surface: string
  text: string
  /** 문장에서 이 단어가 한자 없이 가나로만 적혔다 */
  kanaOnly: boolean
}

export interface Word {
  /** `{JMdict id}:{표기}` — 한 항목에서 표기를 여럿 펼치므로 id 만으로는 겹친다 */
  key: string
  headword: string
  kanji: string
  /** 꼬리 (오쿠리가나) */
  okurigana: string
  reading: string
  /** 한자가 맡는 읽기 — 焦がす 의 `こ` */
  stem: string
  wordClass: WordClass
  pos: string[]
  /** 자동사 vi, 타동사 vt. 대표 뜻이 둘 다거나 동사가 아니면 없다 */
  voice?: 'vi' | 'vt'
  common: boolean
  joyo: boolean
  /** 보통 가나로 적는 말 */
  usuallyKana: boolean
  glossEn: string[]
  examples: Example[]
  /** 같은 표기를 읽는 다른 방법 (行く 의 ゆく). 오답으로 세지 않으려고 둔다 */
  also?: string[]
  /** 경계를 한 글자 잘못 끊은 꼬리 (焦る 의 せる). 꼬리 고르기의 보기로 쓴다. 실제로 쓰는 표기는 넣지 않는다 */
  wrongTails: string[]
}

/** 한자 한 글자로 시작하고 나머지가 히라가나인 표기 */
const SINGLE = /^([\u3400-\u9fff])([ぁ-ん]+)$/
/** 표제어로 안 쓰는 표기 표시 — 검색용·비정상·구식·드문 표기 */
const BAD_KANJI_TAGS = new Set(['sK', 'iK', 'oK', 'rK'])
const BAD_KANA_TAGS = new Set(['sk', 'ik', 'ok', 'rk'])
/** 학습 대상이 아닌 말씨. 겸양어(申す·伺う)는 초급에서 배우는 말이라 뺀 적이 있어도 다시 넣었다 */
const BAD_MISC = new Set(['arch', 'obs', 'vulg', 'rare', 'dated', 'on-mim', 'derog', 'sl', 'X'])
const MAX_LENGTH = 5
const MAX_EXAMPLES = 3

/**
 * 꼬리를 바로 적어야 하는 훈독 부사. 사전의 부사를 모두 받으면 今から, 何で 처럼 이어 붙인 말이 200개 넘게 섞여,
 * 꼬리에 따라 읽기가 갈리는 것(少し·少ない, 全く·全て)과 기본 부사만 손으로 골랐다
 */
const ADVERBS = new Set(
  '必ず 全く 全て 少し 初めて 最も 専ら 自ら 自ずから 直ちに 既に 再び 更に 常に 互いに 恐らく 極めて 改めて 決して 辛うじて 大いに 殊に 誠に 正に 甚だ 強いて 絶えず 果たして 例えば 共に 半ば 主に'.split(' '),
)

export function wordClassOf(pos: Iterable<string>): WordClass | null {
  const all = [...pos]
  if (all.some((p) => p.startsWith('v1') || p.startsWith('v5') || p === 'vk' || p === 'vz')) return 'verb'
  if (all.includes('adj-i') || all.includes('adj-ix')) return 'adj-i'
  if (all.includes('adj-na')) return 'adj-na'
  if (all.includes('adv')) return 'adv'
  return null
}

/** 음독 표기를 히라가나로 바꾼다. 앞뒤에 붙는 표시(-)는 뗀다 */
export const toHiragana = (s: string) =>
  s.replace(/[-.]/g, '').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** 읽기에서 꼬리를 떼어 한자가 맡는 부분을 낸다. 꼬리가 안 맞거나 남는 것이 없으면 null */
export function stemOf(headword: string, reading: string): string | null {
  const m = SINGLE.exec(headword)
  if (!m || !reading.endsWith(m[2])) return null
  return reading.slice(0, -m[2].length) || null
}

const appliesTo = (list: string[], headword: string) => list.includes('*') || list.includes(headword)

/**
 * 한 항목에서 표제어로 쓸 표기를 고른다. 첫 표기가 대표이고, 한자가 다른 흔한 표기
 * (収める 항목의 納める)는 함께 펼친다. 같은 한자에 꼬리만 다른 표기(表わす)는 이표기라 뺀다.
 */
export function headwordsOf(word: JmWord): { text: string; common: boolean }[] {
  const usable = word.kanji.filter((k) => !k.tags.some((t) => BAD_KANJI_TAGS.has(t)))
  const first = usable[0]
  if (!first || !SINGLE.test(first.text)) return []
  const out = [{ text: first.text, common: first.common }]
  for (const k of usable.slice(1)) {
    if (!k.common || k.tags.length > 0 || !SINGLE.test(k.text)) continue
    if (out.some((o) => o.text[0] === k.text[0])) continue
    out.push({ text: k.text, common: true })
  }
  return out
}

function examplesOf(senses: JmWord['sense'], kanji: string): Example[] {
  const all: Example[] = []
  for (const s of senses) {
    for (const e of s.examples ?? []) {
      const ja = e.sentences.find((t) => (t.land ?? t.lang) === 'jpn')
      if (!ja) continue
      const kanaOnly = !/[\u3400-\u9fff]/.test(e.text)
      // 한 항목에서 펼친 다른 한자의 예문을 가져오지 않는다 (納める 에 収める 문장)
      if (!kanaOnly && !e.text.includes(kanji)) continue
      all.push({ tatoeba: e.source.value, surface: e.text, text: ja.text, kanaOnly })
    }
  }
  // 한자로 적힌 문장을 먼저 쓰고, 하나도 없을 때만 가나 문장을 남긴다
  const withKanji = all.filter((e) => !e.kanaOnly)
  return (withKanji.length > 0 ? withKanji : all).slice(0, MAX_EXAMPLES)
}

/** 대표 뜻으로 가른다. 드문 뜻까지 보면 開ける 도 자동사가 된다 (夜が開ける) */
function voiceOf(senses: JmWord['sense']): 'vi' | 'vt' | null {
  const pos = senses.find((s) => s.partOfSpeech.some((p) => p === 'vi' || p === 'vt'))?.partOfSpeech ?? []
  return pos.includes('vi') === pos.includes('vt') ? null : pos.includes('vi') ? 'vi' : 'vt'
}

/** 꼬리를 한 글자 늘이거나 줄인 것 가운데 사전에 없는 표기만 낸다. 行なう 처럼 실제로 쓰는 것은 틀렸다고 할 수 없다 */
export function wrongTailsOf(w: Pick<Word, 'kanji' | 'okurigana' | 'stem'>, spellings: ReadonlySet<string>): string[] {
  const out: string[] = []
  // ゃ·っ·ん 에서 끊은 꼬리는 글자만 보아도 틀린 줄 안다
  if (w.stem.length > 1 && !/^[ゃゅょっんー]/.test(w.stem.at(-1)!)) out.push(w.stem.at(-1)! + w.okurigana)
  if (w.okurigana.length > 1 && !/^[ゃゅょっん]/.test(w.okurigana[1])) out.push(w.okurigana.slice(1))
  return out.filter((t) => !spellings.has(w.kanji + t))
}

/** JMdict 항목 하나를 단어로 바꾼다. 대상이 아니면 빈 배열 */
export function toWords(word: JmWord, isJoyo: (kanji: string) => boolean): Word[] {
  const out: Word[] = []
  for (const { text: headword, common } of headwordsOf(word)) {
    const kana = word.kana.find(
      (r) => appliesTo(r.appliesToKanji, headword) && !r.tags.some((t) => BAD_KANA_TAGS.has(t)),
    )
    const senses = word.sense.filter((s) => appliesTo(s.appliesToKanji, headword))
    if (!kana || senses.length === 0) continue
    const pos = [...new Set(senses.flatMap((s) => s.partOfSpeech))]
    const wordClass = wordClassOf(pos)
    if (wordClass === 'adv' && !ADVERBS.has(headword)) continue
    const stem = stemOf(headword, kana.text)
    const misc = senses[0].misc
    // 대표 뜻이 구일 때만 뺀다. 뒤쪽 뜻까지 보면 上がる 도 빠진다
    if (!wordClass || !stem || senses[0].partOfSpeech.includes('exp') || misc.some((m) => BAD_MISC.has(m))) continue
    const voice = voiceOf(senses)
    const usuallyKana = misc.includes('uk')
    const examples = examplesOf(senses, headword[0])
    // 흔한 말이거나 사전에 예문이 달린 말이어야 한다. 보통 가나로 적는 말은 흔한 말만 남긴다.
    // 예문이 다른 한자로 적혀 못 쓰더라도 쓰이는 말이라는 근거는 된다 (被る 의 蒙った)
    const attested = senses.some((s) => (s.examples ?? []).length > 0)
    if (!common && (!attested || usuallyKana)) continue
    out.push({
      key: `${word.id}:${headword}`,
      headword,
      kanji: headword[0],
      okurigana: headword.slice(1),
      reading: kana.text,
      stem,
      wordClass,
      pos,
      ...(voice && { voice }),
      common,
      joyo: isJoyo(headword[0]),
      usuallyKana,
      glossEn: [...new Set(senses.flatMap((s) => s.gloss.map((g) => g.text)))],
      examples,
      wrongTails: [],
    })
  }
  return out
}

const TO_I: Record<string, string> = { う: 'い', く: 'き', ぐ: 'ぎ', す: 'し', つ: 'ち', ぬ: 'に', ぶ: 'び', む: 'み', る: 'り' }
const TO_A: Record<string, string> = { う: 'わ', く: 'か', ぐ: 'が', す: 'さ', つ: 'た', ぬ: 'な', ぶ: 'ば', む: 'ま', る: 'ら' }
const TO_TE: Record<string, string> = { う: 'って', く: 'いて', ぐ: 'いで', す: 'して', つ: 'って', ぬ: 'んで', ぶ: 'んで', む: 'んで', る: 'って' }

/** 뒤에 다른 말이 이어질 때의 모양 — 抱く → 抱き·抱か·抱いて, 安い → 安 */
function joiningForms(w: Word): string[] {
  const body = w.headword.slice(0, -1)
  if (w.wordClass === 'adj-i') return [body]
  if (w.wordClass !== 'verb') return []
  if (w.pos.some((p) => p.startsWith('v1'))) return [body, `${body}て`]
  const last = w.headword.at(-1)!
  return [TO_I, TO_A, TO_TE].filter((t) => last in t).map((t) => body + t[last])
}

const DERIVED_TAIL = /(すぎる|やすい|にくい|っぽい|らしい|させる|がる)$/
/** 흔한 말이면 한 단어로 본다 (広がる, 怖がる, 憎らしい) */
const SETTLED_TAIL = /(らしい|がる)$/
const PARTICLE_PHRASE = /^.[にがのをもで].{2,}$/

/**
 * 다른 단어를 이어 붙인 말인지 본다 (抱きつく·出すぎる·力になる). 같은 한자의 단어끼리만 견준다.
 * 흔한 말은 남긴다 — 話しかける 처럼 이어 붙인 말이라도 한 단어로 굳은 것이 있다.
 */
export function isCompound(w: Word, siblings: readonly Word[]): boolean {
  if (w.headword.length > MAX_LENGTH) return true
  const startsWithOther = (minJoin: number, minRest: number) =>
    siblings.some(
      (s) =>
        s.headword.length < w.headword.length &&
        joiningForms(s).some(
          (f) => f.length >= minJoin && w.headword.startsWith(f) && w.headword.length - f.length >= minRest,
        ),
    )
  if (DERIVED_TAIL.test(w.headword) && startsWithOther(1, 1)) return !(w.common && SETTLED_TAIL.test(w.headword)) && w.headword !== '嫌がる'
  if (w.common) return false
  return startsWithOther(2, 2) || PARTICLE_PHRASE.test(w.headword)
}

/** 한자별로 묶는다 */
export function groupByKanji(words: readonly Word[]): Map<string, Word[]> {
  const out = new Map<string, Word[]>()
  for (const w of words) {
    const list = out.get(w.kanji)
    if (list) list.push(w)
    else out.set(w.kanji, [w])
  }
  return out
}

/** 표기마다, 드물거나 옛것이 아닌 읽기를 모두 모은다 */
export function readingsBySpelling(words: readonly JmWord[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>()
  for (const w of words) {
    for (const k of w.kanji) {
      if (!SINGLE.test(k.text) || k.tags.some((t) => BAD_KANJI_TAGS.has(t) || t === 'io')) continue
      for (const r of w.kana) {
        if (!appliesTo(r.appliesToKanji, k.text) || r.tags.some((t) => BAD_KANA_TAGS.has(t)) || !/^[ぁ-んー]+$/.test(r.text)) continue
        const set = out.get(k.text) ?? new Set()
        out.set(k.text, set.add(r.text))
      }
    }
  }
  return out
}

export function dropCompounds(words: readonly Word[]): Word[] {
  const groups = groupByKanji(words)
  return words.filter((w) => !isCompound(w, groups.get(w.kanji)!))
}

/** 꼬리에 따라 한자의 읽기가 갈리는가 — 焦(こ·あせ) */
export function splitsReading(group: readonly Word[]): boolean {
  return new Set(group.map((w) => w.stem)).size >= 2
}
