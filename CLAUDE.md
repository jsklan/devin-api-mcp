# devin-api-mcp

MCP servers for the Devin REST API. TypeScript, built with `@modelcontextprotocol/sdk` and `zod`.

## Build & Run

```bash
npm run build      # tsc → dist/
npm test           # build + node --test (gating/assembly tests in test/)
npm run start      # node dist/index.js (unified devin-api server)
node dist/deepwiki.js   # doc-only DeepWiki proxy
```

## Servers

This package exposes two MCP servers:

- **devin-api** (`src/index.ts`) — the unified server. Registers tools based on which keys are present:
  - `DEVIN_PERSONAL_API_KEY` (`apk_user_` prefix; `DEVIN_API_KEY` fallback) → the v1 tool set (20 tools, incl. `gather_sessions`). Sessions are attributed to the key's user.
  - `DEVIN_SERVICE_API_KEY` (`cog_` prefix) → the v3 Organization tool set (33 tools). `org_id` auto-discovered via `/v3/self` at startup.
  - **Gating:** a tool whose backing key is absent is not registered at all (absent from `tools/list`, never present-but-erroring). At least one key is required or the server exits.
  - **Attribution rule:** when both keys are present, the 17 overlapping tool names (session create/list/get/message, knowledge, playbooks, secrets, attachment upload) are v1-backed so sessions stay user-attributed; v3 contributes only its 16 exclusive tools (36 total). This is implemented as first-registration-wins dedup in `src/gating.ts` — v1 registers first.
  - `devin-api-v1` (`src/v1.ts`) and `devin-api-v3` (`src/v3.ts`) are deprecated bin aliases that print a warning and launch the unified server.
- **deepwiki** (`src/deepwiki.ts`) — a documentation-only **proxy**. It is the odd one out: instead of wrapping the REST API, it connects as an MCP *client* to the upstream Devin MCP server (`https://mcp.devin.ai/mcp`, `DEVIN_PERSONAL_API_KEY`) and re-exposes ONLY the three read-only DeepWiki tools (`ask_question`, `read_wiki_structure`, `read_wiki_contents`). All session/knowledge/playbook/schedule tools are filtered out by construction — there is no way to create or manage a Devin session through it. This keeps "Devin = delegation (CLI)" and "DeepWiki = read-only arch/design (MCP)" cleanly separate.

Enterprise endpoints (`/v3/enterprise/...`) and beta endpoints (`/v3beta1/...`) are intentionally excluded.

## Project Structure

```
src/
  index.ts           — unified devin-api server entry point
  server.ts          — buildServer(env): pure tool-set assembly (no network; testable)
  gating.ts          — credential resolution + dedup proxy (first registration wins)
  v1.ts              — deprecated alias → index.js
  v3.ts              — deprecated alias → index.js
  deepwiki.ts        — doc-only filtering proxy to mcp.devin.ai (client + server)
  v1/
    shared.ts         — v1 fetch helpers (devinFetch etc.), session formatting
    tools.ts          — registerV1Tools: session (7, incl. gather_sessions), knowledge (4), playbook (5), secrets (3), attachment (1)
  v3/
    shared.ts         — v3 fetch helper, org_id init, pagination types
    sessions.ts       — session tools (14)
    knowledge.ts      — knowledge tools (4)
    playbooks.ts      — playbook tools (5)
    secrets.ts        — secrets tools (3)
    schedules.ts      — schedule tools (5)
    attachments.ts    — attachment tools (2)
test/                — node:test suite (runs against dist/, so build first)
```

- `dist/` — compiled output (gitignored)
- Published as `@jsklan/devin-api-mcp` on npm

## Key Patterns

- v1: All API calls go through `devinFetch()` / `devinFetchFormData()` / `devinFetchRaw()` from `src/v1/shared.ts`
- v3: All API calls go through `v3Fetch()` / `v3FetchFormData()` / `v3FetchArrayQuery()` from `src/v3/shared.ts`
- v3 paths are relative to `/v3/organizations/{org_id}/` — the org_id is auto-prepended
- Keys are read from `process.env` at request time; registration-time gating uses `resolveCredentials()` (empty strings count as absent)
- Tool schemas use Zod (imported from `zod`)
- v3 list endpoints use cursor-based pagination (`after`/`first`) except schedules (offset-based)
- Each v3 category file exports a `registerXTools(server)` function; `buildServer()` in `src/server.ts` wires everything through the gating proxy
