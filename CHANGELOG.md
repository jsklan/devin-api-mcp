# Changelog

## 1.0.0

**Breaking-ish:** the `devin-api-v1` and `devin-api-v3` servers are unified into a single **`devin-api`** server. Tool names are unchanged; the old bin names remain as deprecated aliases that launch the unified server.

- **One server, two optional keys.** `DEVIN_PERSONAL_API_KEY` (`apk_`, `DEVIN_API_KEY` fallback) enables the v1 tool set; `DEVIN_SERVICE_API_KEY` (`cog_`) enables the v3 tool set. At least one is required.
- **Capability gating.** Tools whose backing key is absent are not registered at all — they don't appear in `tools/list` and can't error at call time.
- **User attribution.** When both keys are present, overlapping capabilities (session create/list/get/message, knowledge, playbooks, secrets, attachment upload) are backed by v1 + the personal key, so sessions stay attributed to the dispatching user. The service key contributes only its v3-exclusive tools (schedules, insights, archive, message history, `delete_session`, `get_attachment`).
- **New tool: `gather_sessions`** (v1-backed) — poll up to 20 sessions until each settles (blocked/finished/expired/suspended) or a timeout elapses; returns final status + recent messages per session.
- **Deprecated:** `devin-api-v1` and `devin-api-v3` bin names (aliases for now, removal in a future major).
- **Unchanged:** the `deepwiki` docs-only proxy server.
- Added a test suite (`npm test`) covering credential resolution and tool gating.

## 0.6.0

- Add `deepwiki` doc-only proxy server.

## 0.5.x and earlier

- `devin-api-v1` (19 tools, personal key) and `devin-api-v3` (33 tools, service key) as separate servers.
