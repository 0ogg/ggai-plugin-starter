# 스텔라 엔진 — 확장 탭 설정 패널 (외부 플러그인용)

> 스텔라의 우측 디테일 `확장` 탭에 내 플러그인의 설정 패널을 추가하는 규약.
> 타입과 접근 헬퍼는 이 템플릿의 `src/stella-api.ts` 에 있다.

## 개념

`확장` 탭은 스텔라 내장 기능(요약·정규식 등)과 외부 플러그인이 **같은 API** 로
등록한 설정 패널 목록을 접이식으로 그리는 호스트다. 패널 하나 =
`{ id, title, order?, render(body, ctx) }`. `render` 는 "이 body 안에 내 설정 UI 를
그린다"만 담당하고, 상태 읽기/쓰기는 전부 `ctx` 로 받는다.

- 확장 탭은 **세션이 열려 있을 때만** 그려진다. 세션 밖 전역 설정이 필요하면 자기
  플러그인의 설정 탭을 따로 쓴다.
- 접이식 껍데기(헤더/접힘)는 호스트가 자동으로 감싼다 — 패널이 직접 그리지 않는다.
  접힘 상태는 패널 id 별로 스텔라가 기억한다.

## 등록

```ts
import { getStellaEngine } from "./stella-api";

// onload 에서 — 스텔라가 늦게 로드될 수 있으므로 onLayoutReady 후 시도
this.app.workspace.onLayoutReady(() => {
  const stella = getStellaEngine(this.app);
  if (!stella) return;

  const unregister = stella.registerSettingsPanel({
    id: "my-plugin:foo",   // 자기 플러그인 id 로 네임스페이스 (충돌 방지)
    title: "내 기능 설정",
    order: 100,            // 낮을수록 위. 내장 패널이 0~99 — 외부는 100 이상 권장
    render(body, ctx) {
      // ctx.getPanelData() / ctx.setPanelData(...) / ctx.rerender() 사용
    },
  });
  // unregister 를 보관했다가 onunload 에서 반드시 호출
});
```

## 컨텍스트(`ctx`)가 주는 것

| 필드 | 용도 |
|---|---|
| `plugin` | 스텔라 플러그인 인스턴스 (`plugin.ai`, `plugin.store` 등 — 타입은 느슨) |
| `activeSessionFile` | 현재 활성 세션 경로 |
| `settings` | 스텔라 내장 활성 설정 스냅샷 — **읽기만**. |
| `patchSettings` | ⚠️ **내장 패널 전용 — 외부 확장은 절대 쓰지 않는다.** 번역/삽화/요약 등 내장 기능 필드와 충돌한다. |
| `getPanelData<T>()` / `setPanelData(patch)` | **외부 확장의 저장 칸.** 패널 id + 활성 세션(없으면 전역) 기준으로 자동 격리 — 세션별 설정이 별도 배선 없이 공짜로 나뉜다. |
| `rerender()` | 이 패널 본문만 다시 그린다 (다른 패널·탭 바깥 UI 영향 없음) |

## 저장 격리 규칙 (가장 중요)

- 외부 확장은 **항상 `getPanelData` / `setPanelData`** 를 쓴다. 저장 위치는 스텔라의
  `PluginData.extensionPanelData[패널id][세션파일 또는 "_global"]` — 다른 패널·스텔라
  본체 설정과 절대 충돌하지 않는다.
- 세션 파일(`session.json`) 자체를 고치는 일은 이 스펙 밖이다 — 스텔라 내부
  store 규약을 따라야 하므로, 필요해지면 스텔라 레포의 `CLAUDE.md` §6 을 확인한다.

## 라이프사이클 주의

- `render(body, ctx)` 는 패널이 다시 그려질 때마다(세션 전환, `rerender()`,
  `setPanelData` 완료 후 등) 호출된다. 매번 `body` 가 비워지고 새로 그려지므로 이전
  렌더의 DOM 리스너를 직접 정리할 필요는 없다.
- `render` 안에서 비동기 조회 후 DOM 에 반영할 때는 렌더 경합에 주의 — 패널 팩토리
  스코프에 카운터를 두고, 비동기 결과가 돌아왔을 때 최신 렌더인지 확인 후 반영한다.
