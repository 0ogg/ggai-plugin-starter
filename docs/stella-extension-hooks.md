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
    async contributeContext({ sessionFile, session, leafId }): Promise<StellaCustomContext[]> {
      // 매 생성·미리보기마다 호출된다. 넣을 게 없으면 빈 배열.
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
  텍스트), `parentText`(생성 시작 지점까지의 본문), `profile`(생성에 쓴 프로필 요약).
- 훅 안에서 AI 를 부를 때는 GGAI Core API(`getGGAICore`)를 직접 쓰면 된다.

## 미리보기와 진실 소스

`contributeContext` 로 넣은 텍스트는 스텔라의 "현재 컨텍스트 확인" 미리보기에도
그대로 보인다(생성과 같은 조립 경로). 최종적으로 API 에 전송된 내용의 진실 소스는
**GGAI Core 의 요청 로그**다 (`api.getRequestLog()` / Core 설정 탭 로그 화면).

## `selectLorebooks` (고급)

기본 키워드 매칭을 통째로 대체한다. 여러 확장이 등록하면 마지막 등록만 적용되고
경고 로그가 남는다. 반환값은 스텔라 로어북 스키마(`StellaLorebook[]`) 그대로여야
하므로, 이 이음새를 쓰려면 스텔라 레포의 `로어북 스펙.md` 와
`src/types/lorebook.ts` 를 확인한 뒤 타입을 맞춘다.
