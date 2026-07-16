/**
 * GGAI Stella Engine 확장 API 타입 + 접근 헬퍼.
 *
 * 스텔라도 npm 패키지가 아니므로 외부 플러그인이 쓸 수 있는 공개 계약만 여기
 * 로컬로 선언한다. 스텔라 내부 타입(StellaSession 등)은 구조 전체를 복제하지
 * 않고 필요한 최소만 느슨하게 잡는다.
 * 사용법·규칙은 docs/stella-settings-panel.md, docs/stella-extension-hooks.md 참조.
 */

import type { App } from "obsidian";

// ─── 확장 탭 설정 패널 (UI 면) ───

export interface StellaSettingsPanelContext {
  /** 스텔라 플러그인 인스턴스. plugin.ai / plugin.store 등 접근 가능 (타입은 느슨). */
  plugin: unknown;
  /** 현재 활성 세션 파일 경로. 확장 탭은 세션이 없으면 그려지지 않으므로 실사용 시 non-null. */
  activeSessionFile: string | null;
  /** 스텔라 내장 활성 설정 스냅샷 — 외부 확장은 읽기만 하고 patchSettings 는 쓰지 않는다. */
  settings: Record<string, unknown>;
  /** 내장 패널 전용 — 외부 확장은 사용 금지 (내장 기능 필드와 충돌). */
  patchSettings: (patch: Record<string, unknown>) => Promise<unknown>;
  /** 외부 확장 전용 저장 칸 읽기. 패널 id + 활성 세션(없으면 전역) 기준 격리. */
  getPanelData: <T = unknown>() => T | undefined;
  /** 외부 확장 전용 저장 칸에 병합 저장 + 이 패널 재렌더. */
  setPanelData: (patch: Record<string, unknown>) => Promise<void>;
  /** 이 패널 본문만 다시 그린다. */
  rerender: () => void;
}

export interface StellaSettingsPanel {
  /** 자기 플러그인 id 로 네임스페이스한 고유 id (예: "my-plugin:foo") */
  id: string;
  title: string;
  /** 낮을수록 위. 내장 패널이 0~99 를 쓰므로 외부는 100 이상 권장. */
  order?: number;
  render(body: HTMLElement, ctx: StellaSettingsPanelContext): void;
}

// ─── 생성 과정 개입 (실행 면) ───

export interface StellaGenerationCompleteInput {
  plugin: unknown;
  /** 세션 파일 경로 */
  sessionFile: string;
  /** 새로 만들어진 AI 노드 id */
  nodeId: string;
  /** 생성된 가시 텍스트 */
  generatedText: string;
  /** 생성 시작 지점(부모)까지의 본문 */
  parentText: string;
  profile: unknown;
}

export interface StellaExtension {
  /** 자기 플러그인 id 로 네임스페이스한 고유 id (예: "my-plugin:foo") */
  id: string;
  /**
   * 전송본 컨텍스트 기여. 슬롯("summary"|"phone")은 엔진이 정의하며 새 슬롯은
   * 엔진 쪽에 실제 소비자가 생겨야 추가된다 — 외부 확장은 보통 쓸 일이 없다.
   */
  contributeContext?(input: {
    plugin: unknown;
    sessionFile: string;
    session: unknown;
    leafId: string;
    settings: Record<string, unknown>;
  }): Array<{ slot: string; text: string }> | Promise<Array<{ slot: string; text: string }>>;
  /** 생성 완료 직후 자동 실행 (병렬, 에러 격리 — 실패해도 생성 저장을 막지 않음). */
  onGenerationComplete?(input: StellaGenerationCompleteInput): void | Promise<void>;
  /**
   * 로어북 선택 대체 (이음새당 단일 소유 — 여럿 등록 시 마지막만 적용).
   * 스텔라 로어북 스키마를 그대로 반환해야 하는 고급 이음새라, 쓰려면
   * docs/stella-extension-hooks.md 의 안내대로 스텔라 레포 타입을 확인할 것.
   */
  selectLorebooks?: (input: unknown) => Promise<unknown[]>;
}

// ─── 스텔라 플러그인 공개 표면 ───

export interface StellaEngineApi {
  /** 확장 탭 설정 패널 등록. 반환 함수 = 해제 (onunload 에서 호출). */
  registerSettingsPanel(panel: StellaSettingsPanel): () => void;
  /** 생성 과정 개입 확장 등록. 반환 함수 = 해제 (onunload 에서 호출). */
  extensions: {
    register(ext: StellaExtension): () => void;
    unregister(id: string): void;
  };
}

/**
 * 스텔라 엔진 플러그인을 가져온다. 미설치/비활성이면 null.
 * 매 사용 시점마다 호출해도 된다(캐시하지 말 것).
 */
export function getStellaEngine(app: App): StellaEngineApi | null {
  const plugin = (app as unknown as {
    plugins?: { plugins?: Record<string, unknown> };
  }).plugins?.plugins?.["ggai-stella-engine"];
  return (plugin as StellaEngineApi | undefined) ?? null;
}
