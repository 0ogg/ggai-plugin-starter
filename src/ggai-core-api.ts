/**
 * GGAI Core 공개 API 타입 + 접근 헬퍼.
 *
 * GGAI Core 는 npm 패키지가 아니라 옵시디언 플러그인이므로, 타입을 여기 로컬로
 * 선언해 둔다 (Core v0.3.0 의 src/api.ts / src/types/* 에서 그대로 옮긴 공개 계약).
 * 사용법·예시는 docs/ggai-core-api.md 참조.
 */

import type { App } from "obsidian";

// ─── 프로필 ───

export type ProviderKind =
  | "anthropic"
  | "openai"
  | "google"
  | "vertex"
  | "openai-compatible"
  | "novelai"
  | "elevenlabs";

export type ProfileKind = "chat" | "text" | "image" | "voice";

/** 외부 플러그인에 노출되는 프로필 뷰. API 키는 절대 포함되지 않는다. */
export interface PublicProfile {
  id: string;
  name: string;
  kind: ProfileKind;
  provider: ProviderKind;
  baseUrl?: string;
  model: string;
  createdAt: number;
  updatedAt: number;
  /** chat/text 프로필: 기본 프로필 여부 */
  isDefault?: boolean;
  /** chat/text/image/voice 프로필별 파라미터 (kind 에 따라 필드가 다름) */
  params?: Record<string, unknown>;
  /** chat/text 프로필: paramsOverride 로 보낼 수 있는 샘플링 키 게이트
   *  (undefined = 전부 허용, 자세한 규칙은 docs/ggai-core-api.md §5) */
  allowedParams?: { topK?: boolean; topP?: boolean; minP?: boolean };
  /** chat 프로필: 모델 능력 플래그 */
  supports?: {
    tools: boolean;
    vision: boolean;
    streaming: boolean;
    systemPrompt: boolean;
  };
}

// ─── 메시지 / 채팅 ───

export interface ToolCall {
  id: string;
  name: string;
  input: unknown;
}

export type ContentBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      source:
        | { kind: "base64"; mediaType: string; data: string }
        | { kind: "url"; url: string };
    };

export interface GGAIChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | ContentBlock[];
  toolCallId?: string;
  toolCalls?: ToolCall[];
}

export interface ToolDefPublic {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ChatRequest {
  /** 생략 시 사용자가 기본값으로 지정한 chat 프로필 사용 */
  profileId?: string;
  messages: GGAIChatMessage[];
  tools?: ToolDefPublic[];
  toolChoice?: "auto" | "none" | "required" | { type: "tool"; name: string };
  paramsOverride?: Record<string, unknown>;
  signal?: AbortSignal;
  /** "생성 중" 토스트에 표시할 기능 이름 (예: "번역") */
  label?: string;
}

export interface ChatResponse {
  text: string;
  reasoning?: string;
  toolCalls: ToolCall[];
  stopReason: "end" | "tool_use" | "max_tokens" | "stop_sequence";
  usage: { inputTokens: number; outputTokens: number };
  raw: unknown;
}

export type ChatEvent =
  | { type: "text-delta"; delta: string }
  | { type: "tool-call-start"; toolCallId: string; name: string }
  | { type: "tool-call-args-delta"; toolCallId: string; delta: string }
  | { type: "tool-call-end"; toolCallId: string; name: string; input: unknown }
  | { type: "done"; response: ChatResponse }
  | { type: "error"; error: { message: string; code?: string } };

// ─── generate / text / image / tts / stt ───

export interface GenerateRequest {
  /** chat 또는 text 프로필 ID. 생략 시 기본 프로필 자동 선택 */
  profileId?: string;
  prompt: string;
  paramsOverride?: Record<string, unknown>;
  signal?: AbortSignal;
  label?: string;
}
export interface GenerateResponse {
  text: string;
  raw: unknown;
}

export interface TextRequest {
  profileId?: string;
  prompt: string;
  paramsOverride?: Record<string, unknown>;
  signal?: AbortSignal;
  label?: string;
}
export interface TextResponse {
  text: string;
  raw: unknown;
}

export interface ImageRequest {
  profileId?: string;
  /** 장면 프롬프트. 프로필의 메인 프롬프트 뒤에 이어붙여 전송된다. */
  prompt: string;
  /** UC(네거티브 프롬프트) 런타임 재지정. 프로필 기본값보다 우선. */
  negativePrompt?: string;
  size?: string;
  n?: number;
  /** NAI parameters snake_case 필드 (width/height/steps/scale/seed …) */
  paramsOverride?: Record<string, unknown>;
  signal?: AbortSignal;
  label?: string;
}
export interface ImageResponse {
  images: Array<
    | { kind: "base64"; mediaType: string; data: string }
    | { kind: "url"; url: string }
  >;
  raw: unknown;
}

export interface TTSRequest {
  profileId: string;
  text: string;
  voice?: string;
  format?: "mp3" | "wav" | "opus";
  signal?: AbortSignal;
  label?: string;
}
export interface TTSResponse {
  audio: { kind: "base64"; mediaType: string; data: string };
  raw: unknown;
}

export interface STTRequest {
  profileId: string;
  audio: { kind: "base64"; mediaType: string; data: string };
  language?: string;
  signal?: AbortSignal;
  label?: string;
}
export interface STTResponse {
  text: string;
  raw: unknown;
}

// ─── 에이전트 / 도구 ───

export interface ToolContext {
  app: App;
  pluginId: string;
  /** 요청이 취소되면 발생. fetch 등에 전달할 것 */
  signal: AbortSignal;
  log: (msg: string) => void;
}

export interface ToolResult {
  content: string | ContentBlock[];
  isError?: boolean;
}

export interface ToolDef {
  name: string;
  description: string;
  /** JSON Schema draft-07 */
  inputSchema: Record<string, unknown>;
  handler: (input: unknown, ctx: ToolContext) => Promise<ToolResult>;
}

export interface TotalUsage {
  inputTokens: number;
  outputTokens: number;
  toolCalls: number;
  turns: number;
}

export interface AgentRequest {
  profileId: string;
  systemPrompt: string;
  userMessage: string | ContentBlock[];
  tools: ToolDef[];
  maxTurns?: number;
  maxToolCallsPerTurn?: number;
  paramsOverride?: Record<string, unknown>;
  initialHistory?: GGAIChatMessage[];
  /** 호출 주체 플러그인 id. registerTool() 로 등록한 영구 도구가 자동 병합됨 */
  pluginId?: string;
  pluginIds?: string[];
  signal?: AbortSignal;
}

export type AgentEvent =
  | { type: "turn-start"; turn: number }
  | { type: "text-delta"; delta: string }
  | { type: "tool-use-start"; toolCallId: string; name: string; input: unknown }
  | { type: "tool-use-end"; toolCallId: string; result: ToolResult; durationMs: number }
  | { type: "turn-end"; turn: number; stopReason: ChatResponse["stopReason"] }
  | { type: "log"; from: string; message: string }
  | { type: "done"; finalText: string; history: GGAIChatMessage[]; usage: TotalUsage }
  | { type: "error"; error: { message: string; turn: number; code?: string } };

// ─── 토큰 계산 / 로그 ───

export type CountTokensInput =
  | string
  | GGAIChatMessage[]
  | { messages: GGAIChatMessage[]; system?: string; tools?: ToolDefPublic[] };

export interface RequestLogSummary {
  id: string;
  createdAt: number;
  profileName: string;
  provider: string;
  model: string;
  transport: string;
  phase: "request" | "response" | "error";
  status?: number;
  error?: string;
  bodyChars: number;
  responseChars: number;
}

// ─── API 본체 ───

export interface GGAIApi {
  version: string;

  listProfiles(kind?: ProfileKind): PublicProfile[];
  getProfile(id: string): PublicProfile | null;

  /** chat/text 프로필 구분 없는 단순 텍스트 생성 (system 프롬프트·멀티턴 불가) */
  generate(req: GenerateRequest): Promise<GenerateResponse>;
  chat(req: ChatRequest): Promise<ChatResponse>;
  chatStream(req: ChatRequest): AsyncIterable<ChatEvent>;
  text(req: TextRequest): Promise<TextResponse>;
  image(req: ImageRequest): Promise<ImageResponse>;
  tts(req: TTSRequest): Promise<TTSResponse>;
  stt(req: STTRequest): Promise<STTResponse>;

  agent(req: AgentRequest): AsyncIterable<AgentEvent>;

  /** 반환된 함수를 onunload() 에서 반드시 호출해 해제한다 */
  registerTool(pluginId: string, tool: ToolDef): () => void;

  getRequestLog(limit?: number): RequestLogSummary[];
  getRequestLogEntry(
    id: string,
    field: "body" | "response" | "error",
    opts?: { maxChars?: number; offset?: number }
  ): { text: string; totalChars: number } | null;
  getErrorLog(limit?: number): unknown[];

  /** 근사 토큰 수 (동기, 네트워크 없음, 오차 ±10% 내외) */
  countTokens(
    input: CountTokensInput,
    opts?: { profileId?: string } | { provider?: ProviderKind; model?: string }
  ): number;

  on(event: "profiles-changed", handler: () => void): () => void;
}

/**
 * GGAI Core API 를 가져온다. Core 미설치/비활성이면 null.
 * 매 사용 시점마다 호출해도 된다(캐시하지 말 것 — Core 가 나중에 켜질 수 있음).
 */
export function getGGAICore(app: App): GGAIApi | null {
  const plugin = (app as unknown as {
    plugins?: { plugins?: Record<string, { api?: GGAIApi }> };
  }).plugins?.plugins?.["ggai-core"];
  return plugin?.api ?? null;
}
