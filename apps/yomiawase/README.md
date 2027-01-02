# yomiawase (読み合わせ)

요메나이(음독)와 yomikae(훈독)의 기록을 한자마다 겹쳐, 한쪽만 읽을 줄 아는 반쪽 한자를 찾는 앱이다.
기획은 `context-notes.md`, 남은 일은 `checklist.md` 에 있다.

```
npm run dev -w apps/yomiawase
npm test -w apps/yomiawase
npm run build -w apps/yomiawase
```

- `npm run build:icon -w apps/yomiawase` 는 요메나이의 아이콘에서 favicon 과 `public/icons/*.svg` 를 만든다. PNG 는 이것을 브라우저로 그린다.
- 두 앱과 주소가 같아야 기록을 읽는다. dev 서버에서는 포트가 달라 지도가 비어 있다.
- 사전은 빌드할 때 `apps/yomenai/public/dict` 와 `apps/yomikae/public/dict` 에서 뽑는다.
- 사전이 바뀌어 폰트에 없는 글자가 생기면 테스트가 알려 준다. `npm run build:fonts` 로 다시 만든다.
  원본은 `apps/yomikae/data/raw/fonts/` 의 Noto Sans JP 와 Pretendard 를 쓴다 (SIL OFL 1.1, `public/fonts/LICENSES.txt`).
