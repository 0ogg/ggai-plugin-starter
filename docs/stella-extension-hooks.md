# 스텔라 엔진 — 생성 과정 개입 확장 (외부 플러그인용)

> 스텔라의 소설/챗 생성 흐름에 끼어드는 실행 면 API. UI 면(설정 패널)은
> `stella-settings-panel.md` 참조. 타입은 `src/stella-api.ts`.

## 개념

스텔라의 "확장"은 옵시디언의 내장/커뮤니티 플러그인 관계와 같다 — 스텔라가 직접
번들한 기능(번역/삽화/요약/알림)도, 외부 플러그인이 꽂은 기능도 **같은 API** 로
동작한다. 개입 방식은 두 가지:

1. **기여형** (여럿 동시 가능) — 기본 흐름에 무언가를 보탠다.
   - `onGenerationComplete` — 생성이 끝난 직후 자동 실행 (외부 확장의 주력 이음새)
   - `contributeContext` — 전송본 컨텍스트 슬롯 채우기 (슬롯은 엔진이 정의: 현재
     `"summary"`, `"phone"` — 외부 확장은 보통 쓸 일 없음)
2. **대체형** (이음새당 단일 소유) — 기본 알고리즘을 통째로 갈아끼운다.
   - `selectLorebooks` — 기본 키워드 매칭 대신 확장이 활성 로어북을 고름 (고급)

## 등록

```ts
import { getStellaEngine } from "./stella-api";

this.app.workspace.onLayoutReady(() => {
  const stella = getStellaEngine(this.app);
  if (!stella) return;

  const unregister = stella.extensions.register({
    id: "my-plugin:auto-thing",  // 자기 플러그인 id 로 네임스페이스
    async onGenerationComplete({ sessionFile, nodeId, generatedText, parentText }) {
      // 생성 직후 자동 실행할 일 (예: 생성문 분석, 외부 저장, 후속 AI 호출)
    },
  });
  // unregister 를 보관했다가 onunload 에서 반드시 호출
});
```

## `onGenerationComplete` 계약

- 모든 등록 확장의 훅이 **병렬** 실행된다 (각각 AI 호출일 수 있어 순차는 느림).
- **에러는 격리된다** — 내 훅이 throw 해도 생성 저장이나 다른 확장을 막지 않는다.
  대신 조용히 콘솔 경고만 남으므로, 사용자에게 보여야 할 실패는 직접 Notice 등으로 알린다.
- 입력: `sessionFile`(세션 경로), `nodeId`(새 AI 노드 id), `generatedText`(생성된
  텍스트), `parentText`(생성 시작 지점까지의 본문), `profile`(생성에 쓴 프로필 요약).
- 훅 안에서 AI 를 부를 때는 GGAI Core API(`getGGAICore`)를 직접 쓰면 된다.

## 주의 — 미리보기와 진실 소스

스텔라의 "현재 컨텍스트 확인" 미리보기는 엔진 기본 조립만 그린다. 외부 확장이
전송본에 개입한 결과의 진실 소스는 **GGAI Core 의 요청 로그**다
(`api.getRequestLog()` / Core 설정 탭 로그 화면).

## `selectLorebooks` (고급)

기본 키워드 매칭을 통째로 대체한다. 여러 확장이 등록하면 마지막 등록만 적용되고
경고 로그가 남는다. 반환값은 스텔라 로어북 스키마(`StellaLorebook[]`) 그대로여야
하므로, 이 이음새를 쓰려면 스텔라 레포의 `로어북 스펙.md` 와
`src/types/lorebook.ts` 를 확인한 뒤 타입을 맞춘다.
