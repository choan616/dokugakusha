// 예문 한 줄 — 배우는 말을 꼬리 색으로 짚고 Tatoeba 문장 번호를 붙인다
import type { Example } from '../dict/types.ts'

export function ExampleLine({ example }: { example: Example }) {
  const at = example.text.indexOf(example.surface)
  return (
    <p className="example">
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
      <small>Tatoeba {example.tatoeba}</small>
    </p>
  )
}
