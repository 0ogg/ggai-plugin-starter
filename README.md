# GGAI Plugin Starter

**GGAI Core** 를 활용하거나 **GGAI Stella Engine** 과 연동하는 옵시디언 플러그인을
바이브 코딩으로 만들기 위한 스타터 템플릿입니다. 클로드코드(Claude Code)와
코덱스(Codex) 어느 쪽으로 열어도 기본 세팅과 작업 규칙이 즉시 잡힙니다.

## 이걸로 뭘 만들 수 있나요

- **GGAI Core 활용 플러그인** — 사용자가 Core 에 등록해 둔 모델 프로필로 채팅·스트리밍·
  이미지 생성·TTS·에이전트를 쓰는 독립 AI 플러그인. API 키 관리는 전부 Core 가 하므로
  내 플러그인은 기능만 만들면 됩니다.
- **스텔라 연동 플러그인** — 스텔라 확장 탭에 설정 패널을 꽂거나, 소설/챗 생성이
  끝날 때마다 자동 실행되는 기능(분석·후처리·외부 연동 등)을 붙이는 플러그인.

## 시작하기

1. 이 레포를 클론하거나 ZIP 으로 받아 폴더 이름을 내 플러그인 이름으로 바꿉니다.
2. 폴더에서 클로드코드 또는 코덱스를 엽니다.
3. 만들고 싶은 걸 말합니다. 예:
   > "선택한 노트 내용을 요약해서 새 노트로 만들어주는 플러그인 만들어줘"
   > "스텔라에서 생성이 끝날 때마다 등장인물 이름을 뽑아 기록하는 확장 만들어줘"

AI 가 `.claude/skills/ggai-plugin-dev/SKILL.md`(클로드코드) / `AGENTS.md`(코덱스)를
읽고 빌드 세팅·API 규칙에 맞춰 작업합니다.

## 직접 빌드하려면

```bash
npm install
npm run build   # → main.js 생성
```

`<내 볼트>/.obsidian/plugins/<플러그인 id>/` 폴더에 `main.js`, `manifest.json`,
`styles.css` 3개 파일을 복사하고 옵시디언에서 플러그인을 활성화하면 됩니다.
개발 중에는 환경변수 `OBSIDIAN_PLUGIN_DIR` 를 그 폴더로 지정하고 `npm run dev` 를
켜 두면 저장할 때마다 자동으로 빌드·복사됩니다.

## 안에 뭐가 있나요

| 경로 | 내용 |
|---|---|
| `src/main.ts` | 동작하는 샘플 (Core 로 한 문장 생성 + 스텔라 데모 패널) |
| `src/ggai-core-api.ts` | GGAI Core 공개 API 타입 + 접근 헬퍼 |
| `src/stella-api.ts` | 스텔라 확장 API 타입 + 접근 헬퍼 |
| `docs/ggai-core-api.md` | Core API 전체 가이드 (채팅/스트리밍/이미지/TTS/에이전트/도구/토큰) |
| `docs/stella-settings-panel.md` | 스텔라 확장 탭 설정 패널 규약 |
| `docs/stella-extension-hooks.md` | 스텔라 생성 과정 개입(훅) 규약 |
| `docs/stella-lorebook.md` | 스텔라 로어북(용어집) 활용 — 내 AI 작업에 붙이기 / 선택 대체 |
| `.claude/skills/ggai-plugin-dev/SKILL.md` | AI 코딩 도구용 작업 규칙 (단일 진실 소스) |

## 필요한 것

- [GGAI Core](https://github.com/0ogg/GGAI-CORE) 플러그인 설치 + 모델 프로필 1개 이상 등록
- 스텔라 연동 기능을 쓸 경우 [GGAI Stella Engine](https://github.com/0ogg/GGAI-STELLA-ENGINE) 설치
