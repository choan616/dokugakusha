// 예문 한 줄 — 배우는 말을 꼬리 색으로 짚고 Tatoeba 문장 번호를 붙인다
import type { Example } from '../dict/types.ts'

/** bare 는 문장 번호를 답한 뒤로 미룬다. 자판이 있는 화면에는 자리가 없다 */
export function ExampleLine({ example, bare = false }: { example: Example; bare?: boolean }) {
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
      {!bare && <small>Tatoeba {example.tatoeba}</small>}
    </p>
  )
}
