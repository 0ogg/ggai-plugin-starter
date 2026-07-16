import { Notice, Plugin } from "obsidian";
import { getGGAICore } from "./ggai-core-api";
import { getStellaEngine } from "./stella-api";

/**
 * 스타터 샘플 플러그인.
 *
 *  1) GGAI Core 트랙 — 명령 "GGAI 테스트 생성": 기본 프로필로 한 문장 생성해 Notice 로 표시.
 *  2) 스텔라 연동 트랙 — 스텔라가 설치돼 있으면 확장 탭에 데모 설정 패널을 등록.
 *
 * 실제 플러그인을 만들 때는 이 파일을 자기 기능으로 교체하면 된다.
 * 규칙(취소 처리, 해제, 저장 격리)은 CLAUDE.md 와 docs/ 참조.
 */
export default class GGAIStarterPlugin extends Plugin {
  /** 등록 해제 함수 모음 — onunload 에서 전부 호출 */
  private disposers: Array<() => void> = [];

  async onload() {
    // ── 1) GGAI Core 트랙: 가장 단순한 AI 호출 ──
    this.addCommand({
      id: "ggai-test-generate",
      name: "GGAI 테스트 생성",
      callback: async () => {
        const api = getGGAICore(this.app);
        if (!api) {
          new Notice("GGAI Core 가 설치/활성화되어 있지 않습니다.");
          return;
        }
        new Notice("생성 중…");
        try {
          const result = await api.generate({
            prompt: "옵시디언 플러그인 개발자를 한 문장으로 응원해줘.",
            label: "스타터 테스트",
          });
          new Notice(result.text);
        } catch (e) {
          // 취소는 e.code === "cancelled" 로 판별 (AbortError 아님 — docs/ggai-core-api.md §3)
          if ((e as { code?: string }).code === "cancelled") return;
          new Notice(`생성 실패: ${(e as Error).message}`);
        }
      },
    });

    // ── 2) 스텔라 연동 트랙: 확장 탭 설정 패널 ──
    // 스텔라가 이 플러그인보다 늦게 로드될 수 있으므로 레이아웃 준비 후 시도한다.
    this.app.workspace.onLayoutReady(() => this.tryRegisterStellaPanel());
  }

  private tryRegisterStellaPanel() {
    const stella = getStellaEngine(this.app);
    if (!stella) return; // 스텔라 미설치 — 코어 트랙만 동작

    const unregister = stella.registerSettingsPanel({
      id: "ggai-starter:demo", // 자기 플러그인 id 로 네임스페이스
      title: "스타터 데모",
      order: 100, // 내장 패널(0~99) 아래
      render(body, ctx) {
        // 외부 확장의 저장은 항상 getPanelData/setPanelData (세션별 자동 격리)
        const data = ctx.getPanelData<{ enabled?: boolean }>() ?? {};
        const row = body.createDiv();
        const toggle = row.createEl("input", { type: "checkbox" });
        toggle.checked = data.enabled ?? false;
        row.createSpan({ text: " 데모 기능 켜기" });
        toggle.addEventListener("change", () => {
          void ctx.setPanelData({ enabled: toggle.checked });
        });
      },
    });
    this.disposers.push(unregister);
  }

  onunload() {
    for (const dispose of this.disposers) dispose();
    this.disposers = [];
  }
}
