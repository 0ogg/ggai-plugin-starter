# 스텔라 엔진 — 생성 과정 개입 확장 (외부 플러그인용)

> 스텔라의 소설/챗 생성 흐름에 끼어드는 실행 면 API. UI 면(설정 패널)은
> `stella-settings-panel.md` 참조. 타입은 `src/stella-api.ts`.

## 개념

스텔라의 "확장"은 옵시디언의 내장/커뮤니티 플러그인 관계와 같다 — 스텔라가 직접
번들한 기능(번역/삽화/요약/알림)도, 외부 플러그인이 꽂은 기능도 **같은 API** 로
동작한다. 개입 방식은 두 가지:

1. **기여형** (여럿 동시 가능) — 기본 흐름에 무언가를 보탠다.
   - `contributeContext` + `slot: "custom"` — **원하는 텍스트를 컨텍스트의 원하는
     위치에 삽입** (외부 확장의 컨텍스트 진입점은 이것 하나다)
   - `onGenerationComplete` — 생성이 끝난 직후 자동 실행
   - `sessionActions` — **세션창 하단 확장 버튼 트레이에 조작 액션 추가**
     (외부 확장의 조작 UI 진입점, 아래 "조작 UI — 두 가지 선택지")
2. **대체형** (이음새당 단일 소유) — 기본 알고리즘을 통째로 갈아끼운다.
   - `selectLorebooks` — 기본 키워드 매칭 대신 확장이 활성 로어북을 고름 (고급)

## 컨텍스트에 텍스트 삽입 — `contributeContext` + `slot: "custom"`

**규칙: 컨텍스트에 뭔가를 넣고 싶으면 반드시 이 슬롯을 쓴다.** 프롬프트 세트 조작,
`selectLorebooks` 대체를 통한 우회 삽입, 히스토리 텍스트 직접 수정 등 다른 경로를
만들지 않는다 — 엔진의 전송본 단일 경로를 타야 미리보기·토큰 예산·생성이 일치한다.

```ts
import { getStellaEngine, type StellaCustomContext } from "./stella-api";

this.app.workspace.onLayoutReady(() => {
  const stella = getStellaEngine(this.app);
  if (!stella) return;

  const unregister = stella.extensions.register({
    id: "my-plugin:mood",  // 자기 플러그인 id 로 네임스페이스
    async contributeContext({ sessionFile, bodyText, leafId }): Promise<StellaCustomContext[]> {
      // 매 생성·미리보기마다 호출된다. 넣을 게 없으면 빈 배열.
      // bodyText = 이번에 실제로 보낼 이야기 본문 (숨김 구간 이미 제외).
      return [
        {
          slot: "custom",
          name: "분위기 노트",           // 디버깅 표시명
          text: "[현재 장면의 분위기: 긴장감 고조]",
          position: "at_depth",          // 아래 배치 표 참조
          depth: 2,                      // 히스토리 끝에서 2번째 깊이
          role: "system",
          order: 100,                    // 같은 위치의 다른 확장과 순서 조정 (클수록 우선)
        },
      ];
    },
  });
  // unregister 를 보관했다가 onunload 에서 반드시 호출
});
```

### 이야기 본문 받기 — `bodyText` (직접 재구성 금지)

확장이 가장 자주 필요로 하는 건 "지금까지의 이야기"다. **본문은 엔진이 준다.**

- `contributeContext` 안에서는 입력의 `bodyText` — 이번 전송본이 실제로 보낼 본문.
- 훅 밖(버튼, 명령, 타이머)에서는 `stella.getSessionBodyText(sessionFile)`.
  마지막으로 처리한 노드 id 를 기억해 두었다면
  `stella.getSessionBodyText(sessionFile, { afterNodeId })` 로 **그 이후 새로 진행된
  부분만** 받을 수 있다(요약·스캔용).

`session` 객체를 파고들어 본문을 직접 조립하지 말 것. 두 가지가 깨진다:

1. 스텔라 본문은 노드마다 **패치(delta)** 를 쌓아 만든다 — 밖에서 맞추기 어렵고,
   맞춰도 스텔라가 바뀌면 조용히 어긋난다.
2. 사용자가 "AI 에게 숨김"(눈 감기기 / 빠른 답장 `/hide` `/comment`)으로 감춰 둔
   구간이 딸려 들어간다. 엔진은 안 보내는데 내 확장만 보게 되고, 그게 컨텍스트로
   되돌아가면 **사용자가 감춘 내용을 AI 가 알게 된다.** `bodyText` 와
   `getSessionBodyText()` 는 이미 빠진 상태로 준다.

노드 단위로 걸러야 하는 특수한 경우에만 `hiddenNodeIds`(숨김 노드 id 집합)를 쓴다.

`onGenerationComplete` 의 `parentText` 는 **성격이 다르다** — 문자 오프셋 기준값
(저장 원문)이라 숨김 구간이 그대로 들어 있다. "내가 붙인 것이 본문 어디인지" 위치
계산에만 쓰고, AI 에게 넘길 재료로는 쓰지 않는다.

### 배치 규칙 (`position` — ST 로어북 position 의미 그대로)

| 값 | 들어가는 자리 |
|---|---|
| `"before_char"` | 캐릭터(시나리오) 설명 앞 |
| `"after_char"` | 캐릭터 설명 뒤 (기본값) |
| `"before_examples"` | 예시 대화 앞 |
| `"after_examples"` | 예시 대화 뒤 |
| `"at_depth"` | 대화 히스토리 속, 끝에서 `depth` 번째 (`role` 로 메시지 역할 지정) |

같은 위치를 쓰는 확장이 여럿이면 `order` 큰 쪽이 우선한다. 스텔라 내장 기능
(폰 문자 기억 등)이 order 100 을 쓰므로, 그보다 앞/뒤에 놓고 싶으면 조정한다.

### 계약

- 여러 확장이 동시에 기여할 수 있고, 각 확장 에러는 격리된다(실패해도 생성 진행).
- 빈 문자열(`text`)은 조용히 무시된다 — "이번엔 안 넣음"은 빈 배열이나 빈 텍스트로.
- **매 생성과 미리보기마다 호출**되므로 파일 읽기 같은 무거운 조회는 확장 쪽에서
  캐시한다.
- `"summary"`/`"phone"` 슬롯은 스텔라 내장 기능(요약/폰) 전용이다 — 외부 확장이
  그 슬롯에 얹으면 내장 기능의 텍스트와 뒤섞이므로 쓰지 않는다.

## 조작 UI — 두 가지 선택지 (자체 조작 UI 금지)

**규칙: 사용자가 누를 버튼이 필요하면 아래 둘 중 하나만 쓴다.** 세션 화면에 자체
버튼/툴바/패널/모달을 직접 붙이지 않는다 — 확장마다 조작 UI 가 늘어나면 화면이
번잡해지고 스텔라의 편집/IME/재렌더 규약과 충돌한다.

### 선택지 A — 확장 버튼 트레이 (`sessionActions`)

세션창 하단 툴바에 퍼즐(🧩) 버튼이 생기고, 탭하면 그 자리에서 등록된 액션 목록이
열린다. 버튼 노출·메뉴·에러 처리는 스텔라가 알아서 한다.

```ts
const unregister = stella.extensions.register({
  id: "my-plugin:actions",
  sessionActions: [
    {
      id: "do-thing",
      title: "내 기능 실행",
      icon: "sparkles",          // Lucide 아이콘, 생략 시 puzzle
      async run({ sessionFile }) {
        // 현재 세션에 대해 실행할 일
      },
    },
  ],
});
```

- 액션 `run` 이 throw 하면 스텔라가 Notice 로 실패를 알린다(다른 기능에 영향 없음).
- 세션 문맥이 필요 없는 전역 기능이면 선택지 B 가 더 맞다.

### 선택지 B — 옵시디언 명령 (`addCommand`)

내 플러그인에서 평범하게 명령을 등록하면, 사용자가 **Commander** 플러그인
(페이지 헤더/리본 등)이나 **모바일 툴바**(옵시디언 설정 > 툴바, 편집 중 키보드 위)로
원하는 곳에 버튼을 배치할 수 있다. 특히 Commander 페이지 헤더에 담은 버튼은
모바일 상단 제목줄에 뜨고, 스텔라가 **제목줄을 꺼 둔 PC 세션창 상단에도 같은
버튼 줄로 미러**해 주므로, 명령 하나 등록으로 모바일/PC 양쪽에 버튼이 생긴다.

```ts
this.addCommand({
  id: "do-thing",
  name: "내 기능 실행",
  icon: "sparkles",   // 버튼으로 배치될 때 이 아이콘이 쓰인다 — 꼭 지정
  callback: () => { /* ... */ },
});
```

### 선택 기준

| 상황 | 선택지 |
|---|---|
| 열린 세션에 대한 조작 (분석, 후처리, 세션 관련 토글) | A — 트레이 |
| 세션과 무관한 전역 기능, 사용자가 배치 위치를 고르게 하고 싶을 때 | B — 명령 |
| 둘 다 해당 | A + B 동시 제공 가능 (같은 함수를 양쪽에서 호출) |

## 생성 직후 자동 실행 — `onGenerationComplete`

```ts
const unregister = stella.extensions.register({
  id: "my-plugin:auto-thing",
  async onGenerationComplete({ sessionFile, nodeId, generatedText, parentText }) {
    // 생성 직후 자동 실행할 일 (예: 생성문 분석, 외부 저장, 후속 AI 호출)
  },
});
```

## `onGenerationComplete` 계약

- 모든 등록 확장의 훅이 **병렬** 실행된다 (각각 AI 호출일 수 있어 순차는 느림).
- **에러는 격리된다** — 내 훅이 throw 해도 생성 저장이나 다른 확장을 막지 않는다.
  대신 조용히 콘솔 경고만 남으므로, 사용자에게 보여야 할 실패는 직접 Notice 등으로 알린다.
- 입력: `sessionFile`(세션 경로), `nodeId`(새 AI 노드 id), `generatedText`(생성된
  텍스트), `parentText`(생성 시작 지점까지의 **저장 원문** — 오프셋 기준값, 숨김 포함),
  `profile`(생성에 쓴 프로필 요약).
- 이야기 본문이 필요하면 `parentText` 가 아니라
  `stella.getSessionBodyText(sessionFile)` 를 쓴다 (위 "이야기 본문 받기" 참조).
- 훅 안에서 AI 를 부를 때는 GGAI Core API(`getGGAICore`)를 직접 쓰면 된다.

## 미리보기와 진실 소스

`contributeContext` 로 넣은 텍스트는 스텔라의 "현재 컨텍스트 확인" 미리보기에도
그대로 보인다(생성과 같은 조립 경로). 최종적으로 API 에 전송된 내용의 진실 소스는
**GGAI Core 의 요청 로그**다 (`api.getRequestLog()` / Core 설정 탭 로그 화면).

## 로어북(용어집) 활용

로어북을 읽거나, 내 확장의 AI 작업에 사용자의 용어집을 붙이거나, 생성 본편의
로어북 선택을 대체하는 방법은 **`stella-lorebook.md`** 에 따로 정리돼 있다.
대부분의 확장은 로어북을 직접 만질 필요가 없다(컨텍스트 삽입은 위의 `custom`
슬롯이 담당) — 그 판단 기준부터 그 문서에서 확인한다.

### `selectLorebooks` (고급)

기본 키워드 매칭을 통째로 대체한다. 여러 확장이 등록하면 마지막 등록만 적용되고
경고 로그가 남는다. 반환값은 스텔라 로어북 스키마(`StellaLorebook[]`) 그대로여야
하므로, 이 이음새를 쓰려면 스텔라 레포의 `로어북 스펙.md` 와
`src/types/lorebook.ts` 를 확인한 뒤 타입을 맞춘다.
