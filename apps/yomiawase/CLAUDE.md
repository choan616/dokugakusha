# CLAUDE.md — yomiawase 앱 규칙

전역 CLAUDE.md 와 저장소 루트 CLAUDE.md 를 따르고, 아래를 더한다.

- **두 앱의 코드와 기록을 고치지 않는다.** `apps/yomenai`, `apps/yomikae` 와 그 IndexedDB 는 읽기만 한다.
- 문제를 내지 않는다. 문제, 복습 일정, 단어장은 두 앱의 몫이고 이 앱은 진단과 방향만 맡는다.
- 안다고 보는 기준은 두 앱의 것을 그대로 쓴다 (`src/state.ts`). 두 앱이 기준을 바꾸면 여기도 맞춘다.
- 사전의 사본을 두지 않는다. 빌드할 때 두 앱의 `public/dict` 를 읽는다. 손으로 고치는 것은 `data/links.json` 뿐이다.
- 일본어를 출력하는 모든 요소에 `lang="ja"` 를 쓴다.
