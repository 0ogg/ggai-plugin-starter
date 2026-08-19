# 스텔라 엔진 — 로어북(용어집) 활용 (외부 플러그인용)

> 로어북(월드 인포/용어집)을 확장에서 쓰는 방법. 대부분의 확장은 **아무것도 할
> 필요가 없다** — 먼저 아래 "언제 로어북을 만질 일이 없는가"를 읽어라.
> 타입은 `src/stella-api.ts`, 훅 전반은 `stella-extension-hooks.md`.

## 로어북이란

스텔라의 로어북은 SillyTavern 월드 인포와 같은 **용어집/설정집**이다. 각 항목
(엔트리)은 키워드(`keys`)와 내용(`content`)을 가지며, 이야기 본문에 키워드가
나타나면 그 내용이 AI 컨텍스트에 끼어든다. `constant` 엔트리는 항상 들어가고,
사용자가 "AI 선별"을 켜 두면 저렴한 모델이 "지금 필요한 엔트리"만 고르기도 한다.

**소설/챗 생성 본편에서는 스텔라가 이 매칭·선별·삽입을 전부 알아서 한다.** 확장이
관여할 이유는 아래 두 경우뿐이다.

## 언제 로어북을 만질 일이 없는가 (대부분)

- **컨텍스트에 텍스트만 더하고 싶다** → 로어북이 아니라 `contributeContext` +
  `slot: "custom"` 을 쓴다 (`stella-extension-hooks.md`). 엔진이 그 텍스트를 가상
  로어북 상시 엔트리로 감싸 원하는 위치에 넣어 주므로, 직접 로어북 파일을 만들
  필요가 없다. **로어북 파일을 새로 만들어 우회 삽입하지 않는다.**
- **생성 본편에 이미 사용자가 로어북을 걸어 두었다** → 그대로 반영된다. 확장이
  손댈 것이 없다.

로어북을 직접 다뤄야 하는 경우는 다음 둘뿐이다.

## 경우 1 — 내 확장이 스스로 AI 작업을 돌리고, 거기에 사용자의 용어집을 붙이고 싶다

번역·요약·분석처럼 **내 확장이 자체 AI 호출**을 하면서 사용자의 로어북(용어집)을
참고 자료로 함께 넣고 싶을 때. 이때 로어북 파일을 직접 읽어 매칭하지 말고 **로어북
허브 하나만 지나간다** — 그래야 사용자의 로어북 확장 설정(키워드 매칭 + "AI 선별을
다른 확장에도 적용")이 자동으로 반영된다.

```ts
import {
  getStellaEngine,
  type StellaLorebook,
  type StellaPluginLorebookAccess,
} from "./stella-api";

async function buildGlossaryForTask(
  app: App,
  sessionFile: string,
  scanText: string,          // 내 작업 대상 본문 (번역 원문 등)
                             // 세션 본문이라면 stella.getSessionBodyText(sessionFile) 로 받는다
                             // — session 을 직접 조립하면 숨긴 구간이 딸려 온다
  myTaskPrompt: string,      // 내가 AI 에 보낼 작업 지침 전문
  lorebookIds: string[]      // 사용할 로어북 id (사용자가 고르게 한 값 등)
): Promise<string> {
  if (!getStellaEngine(app)) return "";           // 스텔라 미설치
  const stella = (app as any).plugins.plugins["ggai-stella-engine"] as
    StellaPluginLorebookAccess;

  // 1) 로어북 로드 — 사라진 id 는 건너뛴다.
  const books: StellaLorebook[] = [];
  for (const id of lorebookIds) {
    const item = await stella.store.getLorebookById(id);
    if (item) books.push(item.lorebook);
  }
  if (books.length === 0) return "";

  // 2) 허브 경유 — 키워드 매칭 + (설정 시) AI 선별을 합쳐 준다.
  return stella.lorebookPlus.buildTaskLorebookText({
    sessionFile,               // 세션과 무관한 실행이면 "" (전역 설정 사용)
    books,
    scanText,
    taskPrompt: myTaskPrompt,  // "어떤 작업에 쓰일지"를 선별 모델에게 알려 준다
    taskLabel: "내 작업",       // AI 호출 로그 표시용
  });
}
```

반환값은 매칭된 엔트리 내용을 이어붙인 문자열이다. 이걸 내 작업 프롬프트의 원하는
자리(용어집 블록 등)에 끼워 AI 를 호출하면 된다.

### 허브 계약

- **로어북 텍스트가 필요하면 이 허브만 쓴다.** 로어북 파일을 직접 파싱해 매칭하는
  코드를 만들지 않는다 — 앞으로 추가될 로어북 강화 옵션도 이 허브를 지나가야 자동
  적용된다 (스텔라 내장 번역/삽화도 전부 이 허브를 쓴다).
- `taskPrompt` 에는 **내가 실제로 AI 에 보낼 지침 전문**을 넣는다. 사용자가 "AI
  선별을 다른 확장에도 적용"을 켜 두면, 선별 모델이 이 지침과 본문을 함께 보고
  "이 작업에 정말 필요한 엔트리"만 고른다. 지침을 안 넘기면 선별 품질이 떨어진다.
- `sessionFile` 은 세션 경로. 세션과 무관한 실행(전역 기능)이면 빈 문자열을 넘겨
  전역 로어북 확장 설정으로 판단하게 한다.
- 선별이 실패하거나 꺼져 있으면 **키워드 매칭 결과로 조용히 진행**한다(작업이
  멈추지 않는다). 로어북이 없으면 빈 문자열.
- **로어북 id 를 어디서 얻나** — 보통 내 확장의 설정 패널에서 사용자가 고르게 한다
  (`stella-settings-panel.md`). 목록은 `stella.store.getLorebooks()` 로 얻어
  `item.lorebook.meta.id` / `item.lorebook.meta.name` 을 쓴다.

## 경우 2 — 엔진이 "어떤 로어북을 쓸지"를 통째로 바꾸고 싶다 (고급)

생성 본편의 기본 로어북 선택 자체를 대체하려면 `selectLorebooks` 훅을 쓴다.
이음새당 단일 소유(여럿 등록 시 마지막만 적용)이며, 반환값이 스텔라 로어북 스키마
전체여야 한다. 상세와 주의는 `stella-extension-hooks.md` 의 "`selectLorebooks`"
절을 본다.

## 하지 말 것

- 로어북 파일(`GGAI/LOREBOOKS/.../lorebook.json`)을 직접 만들거나 고치지 않는다.
  읽기는 `store.getLorebooks()` / `getLorebookById()` 공개 조회만 쓴다.
- 로어북을 만들어 컨텍스트에 우회 삽입하지 않는다 — 컨텍스트 삽입은
  `contributeContext` + `slot: "custom"` 하나뿐이다.
- 로어북 매칭 로직을 직접 구현하지 않는다 — 경우 1 의 허브를 쓴다.
