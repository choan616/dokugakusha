// 답한 뒤 윗줄 바로 아래에 깔리는 판정 띠 — 정답은 무채색, 오답만 붉다
export const Verdict = ({ ok, answer }: { ok: boolean; answer: string }) => {
  const skipped = !ok && answer === ''
  return (
    <p className={`verdict ${ok ? 'is-ok' : skipped ? 'is-skip' : 'is-ng'}`}>
      {ok ? '정답' : skipped ? '넘김' : '오답'}
      {!ok && !skipped && <s lang="ja">{answer}</s>}
    </p>
  )
}
