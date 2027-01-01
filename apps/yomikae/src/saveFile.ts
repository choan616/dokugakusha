// 만든 글을 파일로 내보낸다 — 휴대폰은 공유 창, 그 밖에는 내려받기

/** 사용자가 공유 창을 닫으면 false */
export async function saveFile(name: string, text: string, type: string): Promise<boolean> {
  const file = new File([text], name, { type })
  // 휴대폰은 내려받은 파일을 찾기 어렵다. 공유 창이 있으면 바로 보낼 곳을 고른다
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
