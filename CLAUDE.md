# devin-api-mcp

MCP server for the Devin REST API. TypeScript, built with `@modelcontextprotocol/sdk` and `zod`.

## Build & Run

```bash
npm run build      # tsc → dist/
npm test           # build + node --test (gating/assembly tests in test/)
npm run start      # node dist/index.js (unified devin-api server)
```

## The server

One unified **devin-api** server (`src/index.ts`). Registers tools based on which keys are present:

- `DEVIN_PERSONAL_API_KEY` (`apk_user_` prefix; `DEVIN_API_KEY` fallback) → the v1 tool set (20 tools, incl. `gather_sessions`) **plus** the 3 DeepWiki docs proxy tools. Sessions are attributed to the key's user.
- `DEVIN_SERVICE_API_KEY` (`cog_` prefix) → the v3 Organization tool set (33 tools). `org_id` auto-discovered via `/v3/self` at startup.
- `get_setup_docs` is **always** registered — it serves the canonical setup/credential docs from `src/setup-docs.ts`. With no keys at all the server starts in **setup mode** (only that tool, instructions tell the agent to walk the user through setup) instead of exiting.
- **Gating:** a tool whose backing key is absent is not registered at all (absent from `tools/list`, never present-but-erroring).
- **Attribution rule:** when both keys are present, the 17 overlapping tool names (session create/list/get/message, knowledge, playbooks, secrets, attachment upload) are v1-backed so sessions stay user-attributed; v3 contributes only its 16 exclusive tools. Implemented as first-registration-wins dedup in `src/gating.ts` — v1 registers first. Totals: personal 24, service 34, both 40.
- **DeepWiki tools** (`ask_question`, `read_wiki_structure`, `read_wiki_contents`) are statically-registered proxies: schemas mirror the upstream Devin MCP (`https://mcp.devin.ai/mcp`, override with `DEEPWIKI_UPSTREAM_URL`, optional `DEVIN_ORG_ID` header); calls are forwarded via a lazy memoized MCP client authenticated with the personal key. Only these three read-only tools are ever forwarded.

Deprecated bin aliases (print a warning, kept for back-compat, removal in a future major):

- `devin-api-v1` / `devin-api-v3` (`src/v1.ts`, `src/v3.ts`) → launch the unified server.
- `deepwiki` (`src/deepwiki.ts`) → still runs the standalone docs-only proxy for configs that register it separately; the same tools live in the unified server since 1.1.0.

Enterprise endpoints (`/v3/enterprise/...`) and beta endpoints (`/v3beta1/...`) are intentionally excluded.

## Docs single-source rule

`src/setup-docs.ts` is the **single source of truth** for setup/credential/migration documentation, served via the `get_setup_docs` tool. The README is deliberately a thin quickstart that points at it — when changing credentials, env vars, install flows, or migration guidance, edit `setup-docs.ts` (and only touch the README if the quickstart command itself changes). Do not re-add detailed tables to the README.

## Project Structure

```
src/
  index.ts           — unified devin-api server entry point (setup-mode aware)
  server.ts          — buildServer(env): pure tool-set assembly (no network; testable)
  gating.ts          — credential resolution + dedup proxy (first registration wins)
  setup-docs.ts      — canonical setup/credential docs (served by get_setup_docs)
  v1.ts              — deprecated alias → index.js
  v3.ts              — deprecated alias → index.js
  deepwiki.ts        — deprecated standalone docs-only proxy bin
  deepwiki/
    shared.ts         — lazy upstream MCP client (mcp.devin.ai), callUpstreamTool
    tools.ts          — registerDeepwikiTools: 3 static proxy tools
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
