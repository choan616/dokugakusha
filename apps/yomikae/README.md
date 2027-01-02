# yomikae — 読み替え

**꼬리(오쿠리가나)를 바꿔 끼우면 읽기가 바뀌는 한자를 익히는 앱.** 焦がす(こがす)와 焦る(あせる)처럼
같은 한자가 꼬리에 따라 다르게 읽히는 말을 한자 단위 카드로 본다. 요메나이와는 별도 앱이다.
이름은 読み替える(한자를 다른 읽기로 읽다)에서 왔다.

## 화면

- **찾기** — 한자, 가나, 한국어 뜻으로 찾는다. 활용형(焦った)이나 문장을 그대로 넣어도 된다. 비어 있으면 오늘의 한자가 나온다.
- **한자 카드** — 아래에서 꼬리를 고르면 한자에 매달린다. 읽기는 한자를 눌러야 보인다. 자동사와 타동사의 짝을 〜が·〜を 로 나란히 놓는다.
- **수준 진단** — 꼬리와 뜻을 보고 한자의 읽기를 친다. 쉬운 코스부터 묻고, 흔들리기 시작하는 코스를 찾으면 끝낸다. 코스는 말의 난이도이고 `data/levels.json` 에 있다.
- **읽기 연습** — 처음 보는 말은 읽기와 뜻과 예문을 먼저 보이고, 다른 한자를 사이에 두고 묻는다(설정에서 끌 수 있다). 같은 한자가 꼬리를 바꿔 이어 나온다. 틀린 말은 끝에 한 번 더 나오고 다음 연습에도 먼저 나온다.
  맞힌 말은 간격을 늘려 가며 다시 나온다(FSRS). 두 번 넘게 맞힌 말은 예문에 나온 활용형으로 묻는다.
- **꼬리 고르기** — 한자와 뜻을 보고 어디부터 가나로 적는지 고른다. 자동사와 타동사의 짝이 보기에 나온다.
- **소리가 같은 말** — 소리와 뜻, 빈칸이 있는 예문을 보고 한자를 고른다 (測る·計る·量る).
- **단어장** — 한자 카드에서 말을 담고 책 이름과 메모를 붙인다. 담은 말은 연습에 먼저 나오고, 책 하나만 골라 연습할 수도 있다.
- **다시보기** — 틀린 말이나 단어장의 말을 채점 없이 넘겨 본다. 못 읽는 말만 모아 다시 풀 수도 있다.
- **입력** — 앱이 그린 로마자 자판으로 친다. 설정에서 기기 키보드, 자판 배열, 누를 때의 소리와 진동을 고른다(요메나이와 같다).
- **백업** — 설정에서 Google Drive 와 맞추거나 파일로 내보낸다. 빌드에 `VITE_GOOGLE_CLIENT_ID` 가 없으면 Drive 단추가 나오지 않는다.
- **리포트** — 흔들리는 코스, 틀리는 까닭, 아직 못 읽는 말, 학습한 날, 읽기가 갈리는 한자 163자의 읽기 지도.
- **내 노트** — 카드에서 담은 한자와 한 줄 메모. 노트와 뜻 판정과 답 기록을 파일로 내보내고, 불러오면 지금 것과 합친다.
- **뜻 검수** — 설정의 「화면」 제목을 1초 넘게 누르면 그 기기에서만 열린다(요메나이와 같다). 초안에 맞음·애매·고침을 남긴다. 판정은 기기에 저장되고, 복사하거나 파일로 내보낸다.

## 원본 내려받기

원본은 커밋하지 않는다. 받아서 `data/raw/` 에 둔다.

- `jmdict-examples-eng-*.json.tgz` — 단어, 영어 뜻, 예문. 압축을 푼다
- `kanjidic2-en-*.json.tgz` — 상용한자 여부. 압축을 푼다
- `fonts/NotoSansJP-Bold.otf` — notofonts/noto-cjk 의 `Sans/SubsetOTF/JP`
- `fonts/Pretendard-Regular.woff2`, `Pretendard-Bold.woff2` — orioncactus/pretendard 의 `web/static/woff2`. 폰트 셋은 글자가 늘어 다시 만들 때만 필요하다
- `fonts/MPLUSRounded1c-Bold.ttf` — google/fonts 의 `ofl/mplusrounded1c` (SIL OFL 1.1). 아이콘의 む 를 다시 그릴 때만 필요하다

앞의 둘은 jmdict-simplified 저장소(scriptin/jmdict-simplified)의 릴리스에 있다. 지금 `data/words.json` 은
릴리스 `3.6.2+20261221203755` 로 만들었다.

## 명령

저장소 루트에서 실행한다. 스크립트와 테스트는 Node 22.18 이상이 필요하고, 빌드는 배포 환경의 Node 20 에서도 된다.

```
npm run dev -w apps/yomikae
npm test -w apps/yomikae
npm run build -w apps/yomikae
npm run build:words -w apps/yomikae      # data/raw → data/words.json
npm run build:dict -w apps/yomikae       # words.json + meanings.json + levels.json + pairs.json + examples.json → public/dict/words.json
npm run build:fonts -w apps/yomikae      # 화면에 나오는 글자만 담은 폰트
npm run build:icon -w apps/yomikae       # favicon 과 public/icons/*.svg. PNG 는 이것을 브라우저로 그려 만든다
```

## 오프라인

빌드가 `dist/` 의 파일 목록과 판 번호를 `src/sw.js` 에 채워 `dist/sw.js` 를 만든다. dev 서버에는 서비스 워커가 없으니
오프라인은 `npm run build` 뒤 `npm run preview` 로 본다. 새 판은 「바꾸기」를 누르거나 앱을 모두 닫은 뒤에 적용된다.

## 앱에서 한 뜻 검수를 반영하기

앱의 「뜻 검수」에서 내보낸 파일을 아래처럼 넣는다. 맞음과 고침은 검수 완료가 되고, 애매는 목록으로만 나온다.

```
npm run apply:review -w apps/yomikae -- <yomikae-review.tsv 의 전체 경로>
npm run build:dict -w apps/yomikae
```

## 데이터 출처

- 단어·영어 뜻은 JMdict, 한자 정보는 KANJIDIC2 (EDRDG, CC BY-SA 4.0)
- 예문은 Tatoeba (CC BY). 문장 번호를 `tatoeba` 필드에 남긴다
- 한국어 뜻은 이 저장소에서 쓴다 (`data/meanings.json`)
- 자동사와 타동사의 짝은 손으로 고른다 (`data/pairs.json`)
- 예문의 읽기와 한국어 해석은 `data/examples.json` 에 둔다
- 폰트는 Noto Sans JP 와 Pretendard 서브셋 (SIL OFL 1.1, `public/fonts/LICENSES.txt`)
