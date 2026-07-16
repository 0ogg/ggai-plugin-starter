# CLAUDE.md

이 레포는 **GGAI Core / GGAI Stella Engine 연동 옵시디언 플러그인 스타터 템플릿**이다.

작업을 시작하기 전에 `.claude/skills/ggai-plugin-dev/SKILL.md` 를 읽는다 — 시작 절차,
문서 라우팅, 절대 규칙, 완료 체크리스트가 전부 거기 있다. 이 파일은 그 스킬을
가리키는 진입점일 뿐이며, 규칙 본문을 여기 중복해서 쌓지 않는다.

핵심 요약 (자세한 내용은 스킬 파일):
- 모든 AI 호출은 GGAI Core 경유 (`src/ggai-core-api.ts` 의 `getGGAICore`). API 키,
  프로바이더 어댑터 직접 구현 금지.
- 스텔라 연동은 `src/stella-api.ts` 의 `getStellaEngine` + `docs/stella-*.md` 규약.
- 등록한 것은 `onunload()` 에서 전부 해제.
- 빌드 `npm run build`, 설치 = vault 의 `.obsidian/plugins/<id>/` 에 3개 파일 복사.
