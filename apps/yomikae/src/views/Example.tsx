// 예문 한 줄 — 배우는 말을 꼬리 색으로 짚는다
import type { Example } from '../dict/types.ts'

/** source 는 Tatoeba 문장 번호를 붙인다. 문제를 푸는 화면에서는 눈에 걸리므로 뺀다. bare 는 자판 위에 들어가게 줄인다 */
export function ExampleLine({ example, bare = false, source = false }: { example: Example; bare?: boolean; source?: boolean }) {
  const at = example.text.indexOf(example.surface)
  return (
    <p className={bare ? 'example bare' : 'example'}>
      <span lang="ja">
        {at < 0 ? (
          example.text
        ) : (
          <>
            {example.text.slice(0, at)}
            <em>{example.surface}</em>
            {example.text.slice(at + example.surface.length)}
          </>
        )}
      </span>
      {source && <small>Tatoeba {example.tatoeba}</small>}
    </p>
  )
}
