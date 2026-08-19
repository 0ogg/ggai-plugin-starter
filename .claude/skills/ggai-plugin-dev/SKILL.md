---
name: ggai-plugin-dev
description: GGAI Core 를 활용하거나 GGAI Stella Engine 과 연동하는 옵시디언 플러그인을 만들 때 사용. AI 호출(chat/generate/image/tts/agent), 스텔라 확장 탭 패널, 생성 완료 훅 등 GGAI 관련 기능을 구현·수정하기 전에 반드시 이 스킬을 먼저 읽는다.
---

# GGAI 플러그인 개발 스킬

이 레포는 GGAI Core / Stella Engine 연동 옵시디언 플러그인의 스타터 템플릿이다.
빌드 세팅, 타입, 접근 헬퍼, 샘플 코드가 이미 갖춰져 있다 — 새로 만들지 말고 여기 있는 것을 쓴다.

## 시작 절차 (새 플러그인)

1. `manifest.json` 의 `id`/`name`/`description`/`author` 와 `package.json` 의 `name` 을
   사용자의 플러그인에 맞게 바꾼다. id 는 영어 kebab-case.
2. `src/main.ts` 의 샘플 명령/패널을 사용자가 요청한 기능으로 교체한다.
3. 빌드: `npm install` 후 `npm run build` (tsc 타입 체크 + esbuild 번들 → `main.js`).
4. 설치: `<vault>/.obsidian/plugins/<plugin-id>/` 폴더에 `main.js`, `manifest.json`,
   `styles.css` 3개 파일 복사 → 옵시디언에서 플러그인 활성화.
   (개발 중엔 환경변수 `OBSIDIAN_PLUGIN_DIR` 를 그 폴더로 지정하고 `npm run dev` 를
   켜 두면 저장할 때마다 자동 빌드+복사된다.)

## 문서 라우팅 — 구현 전 해당 문서를 먼저 읽는다

| 하려는 일 | 읽을 문서 |
|---|---|
| AI 호출 전반 (chat/스트리밍/generate/이미지/TTS/에이전트/도구/토큰/취소) | `docs/ggai-core-api.md` |
| 스텔라 확장 탭에 설정 UI 추가 | `docs/stella-settings-panel.md` |
| **스텔라 컨텍스트(전송본)에 텍스트 삽입**, **조작 버튼 추가**, 생성 완료 후 자동 실행, 로어북 선택 대체 | `docs/stella-extension-hooks.md` |
| 내 확장의 AI 작업(번역/요약/분석)에 사용자 **로어북(용어집)** 붙이기 / 로어북 읽기 | `docs/stella-lorebook.md` |

타입과 접근 헬퍼는 이미 있다:
- `src/ggai-core-api.ts` — GGAI Core 공개 타입 전체 + `getGGAICore(app)`
- `src/stella-api.ts` — 스텔라 확장 API 타입 + `getStellaEngine(app)`

## 절대 규칙

1. **API 키·프로바이더 어댑터를 직접 구현하지 않는다.** 모든 AI 호출은 GGAI Core
   경유 (`getGGAICore(this.app)`). 사용자에게 API 키를 묻는 설정도 만들지 않는다 —
   모델/키 관리는 전부 Core 설정 탭의 몫이다.
2. **가용성 체크**: Core/스텔라는 없거나 늦게 로드될 수 있다. `getGGAICore`/
   `getStellaEngine` 결과를 캐시하지 말고 사용 시점마다 null 체크. 스텔라 등록은
   `this.app.workspace.onLayoutReady(...)` 안에서 시도한다.
3. **해제 대칭**: `registerTool`/`registerSettingsPanel`/`extensions.register` 가
   반환하는 해제 함수를 보관했다가 `onunload()` 에서 전부 호출한다.
4. **취소 판별은 `e.code === "cancelled"`** 로 한다. `e.name === "AbortError"` 에
   의존하지 않는다. 취소는 에러 표시 없이 조용히 UI 만 복구한다.
5. **id 네임스페이스**: 스텔라에 등록하는 모든 id 는 `"<내플러그인id>:<이름>"` 형식.
   패널 `order` 는 100 이상 (내장이 0~99).
6. **저장 격리**: 스텔라 확장 패널의 상태 저장은 `ctx.getPanelData`/`setPanelData` 만.
   `ctx.patchSettings` 는 스텔라 내장 전용이라 절대 쓰지 않는다.
7. **컨텍스트 삽입 진입점은 하나** — 스텔라의 전송본에 텍스트를 넣을 때는
   `contributeContext` + `slot: "custom"` 만 쓴다 (배치는 position/depth/role/order
   필드로 지정, `docs/stella-extension-hooks.md`). 프롬프트 세트 조작, 로어북 파일
   생성, `selectLorebooks` 대체를 통한 우회 삽입 등 자체 삽입 경로를 만들지 않는다.
   `"summary"`/`"phone"` 슬롯은 스텔라 내장 전용이라 쓰지 않는다.
8. **조작 UI 도 진입점 두 가지뿐** — 사용자가 누를 버튼이 필요하면
   ① `sessionActions`(스텔라 하단 확장 버튼 트레이) 또는 ② 옵시디언 명령
   (`addCommand` — 사용자가 Commander/모바일 툴바로 배치. Commander 페이지 헤더
   버튼은 제목줄을 꺼 둔 PC 세션창 상단에도 스텔라가 미러 표시) 중에서 고른다
   (`docs/stella-extension-hooks.md` "조작 UI" 참조).
   세션 화면에 자체 버튼/툴바/패널/모달을 직접 붙이지 않는다.
9. **이야기 본문은 스텔라가 준 것만 쓴다** — `contributeContext` 안에서는 입력의
   `bodyText`, 훅 밖에서는 `stella.getSessionBodyText(sessionFile[, {leafId, afterNodeId}])`.
   `session` 객체를 파고들어 본문을 조립하지 않는다: 본문은 노드 패치를 쌓아 만드는
   구조라 밖에서 맞출 수 없고, 맞춰도 사용자가 "AI 에게 숨김"으로 감춰 둔 구간이
   딸려 들어가 **감춘 내용이 AI 에게 되돌아간다.** `onGenerationComplete` 의
   `parentText` 는 오프셋 기준 저장 원문(숨김 포함)이라 위치 계산 전용이다.
10. **스텔라 내부 데이터(session.json, scenario.json 등)를 직접 읽거나 고치지 않는다.**
   공개 이음새(패널 저장 칸, 컨텍스트 기여, 조작 액션, 생성 완료 훅 입력값)로
   충분하지 않은 요구가 나오면 구현 전에 사용자에게 알리고 확인받는다.
11. 사용자 노출 텍스트는 한국어, 코드 식별자·파일명은 영어.

## 완료 체크리스트

1. `npm run build` 성공 (타입 에러 0)
2. 테스트 vault 에 설치해 수동 확인 (Core 미설치 상태에서도 에러 없이 동작해야 함)
3. `onunload` 에서 모든 등록이 해제되는지 확인 (플러그인 껐다 켜기 2회로 검증)
