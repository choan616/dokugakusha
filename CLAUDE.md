# CLAUDE.md — 저장소 공통 규칙

전역 CLAUDE.md 규칙을 그대로 따른다. 이 파일은 저장소 전체에 걸리는 규칙만 담는다.
앱별 규칙·결정·체크리스트는 각 앱 디렉터리에 있다.

## 구조

npm workspaces 모노레포다 (`workspaces: ["apps/*", "packages/*"]`).

- `apps/yomenai/` — 일본어 한자 읽기 학습 PWA. 규칙은 `apps/yomenai/CLAUDE.md`,
  열린 일은 `apps/yomenai/checklist.md`, 결정은 `apps/yomenai/decisions.md`.
- `apps/yomikae/` — 오쿠리가나 학습 앱. 규칙은 `apps/yomikae/CLAUDE.md`,
  열린 일은 `apps/yomikae/checklist.md`, 결정은 `apps/yomikae/context-notes.md`.
- `apps/yomiawase/` — 두 앱의 기록을 겹쳐 보는 진단 앱. 규칙은 `apps/yomiawase/CLAUDE.md`,
  열린 일은 `apps/yomiawase/checklist.md`, 결정은 `apps/yomiawase/context-notes.md`.
- `packages/` — 아직 없다. 두 앱 이상이 같은 코드를 쓰게 될 때 만든다.

한 앱 안의 작업은 그 앱의 `CLAUDE.md` 를 먼저 읽는다. 앱 안 경로(`src/`, `tools/`, `data/`
등)는 모두 그 앱 디렉터리 기준이다.

## 의존성·락파일

- 락파일(`package-lock.json`)과 `node_modules/` 는 **루트에 하나**만 둔다. 앱 디렉터리에서
  `npm install` 하지 않는다.
- `npm install` 은 사용자 확인 후 실행한다.

## 명령 실행

앱 명령은 앱 디렉터리에서 돌리거나 루트에서 `-w apps/<앱>` 으로 돌린다.

```
npm test -w apps/yomenai
npm run build -w apps/yomenai
npm run e2e -w apps/yomenai
```

## 배포

`.github/workflows/deploy.yml` 이 `main` 푸시마다 `apps/yomenai`, `apps/yomikae`, `apps/yomiawase` 를 빌드해 GitHub Pages 에
올린다. 사이트 하나를 앱마다 하위 폴더로 나눠 쓴다 — `choan616.github.io/dokugakusha/<앱>/`
(앱의 vite `base`·PWA `scope` 와 `deploy.yml` 의 복사 경로를 같이 맞춘다, 2026-12-06 저장소 이름 변경). `main` 에 직접 푸시하지 않는다 — 새 브랜치에서 작업하고 PR 로 올린다.
