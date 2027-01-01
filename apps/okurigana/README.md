# okurigana (가칭)

**꼬리(오쿠리가나)를 바꿔 끼우면 읽기가 바뀌는 한자를 익히는 앱.** 焦がす(こがす)와 焦る(あせる)처럼
같은 한자가 꼬리에 따라 다르게 읽히는 말을 한자 단위 카드로 본다. 요메나이와는 별도 앱이다.

## 원본 내려받기

원본은 커밋하지 않는다. jmdict-simplified 저장소(scriptin/jmdict-simplified)의 릴리스에서 아래 두 파일을
받아 압축을 풀고 `data/raw/` 에 둔다. 지금 `data/words.json` 은 릴리스 `3.6.2+20261221203755` 로 만들었다.

- `jmdict-examples-eng-*.json.tgz` — 단어, 영어 뜻, 예문
- `kanjidic2-en-*.json.tgz` — 상용한자 여부

## 명령

Node 22.18 이상이면 설치 없이 돈다. 앱 디렉터리에서 실행한다.

```
node tools/extract-words.ts                                       # data/raw → data/words.json
node --test tools/lib/extract.test.ts tools/meanings.test.ts      # 추출 규칙과 뜻 파일 확인
```

## 데이터 출처

- 단어·영어 뜻은 JMdict, 한자 정보는 KANJIDIC2 (EDRDG, CC BY-SA 4.0)
- 예문은 Tatoeba (CC BY). 문장 번호를 `tatoeba` 필드에 남긴다
- 한국어 뜻은 이 저장소에서 쓴다 (`data/meanings.json`)
