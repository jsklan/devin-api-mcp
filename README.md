# devin-api-mcp

A single **`devin-api`** MCP server providing **full Devin API coverage** — manage sessions, knowledge, playbooks, secrets, schedules, and attachments programmatically from any MCP client — plus a documentation-only DeepWiki proxy.

The hosted [Devin MCP](https://docs.devin.ai/work-with-devin/devin-mcp) server bundles documentation lookups together with session/platform management in one server, and routes all operational tools through the v3 API (which rejects personal `apk_` keys, so sessions can't be attributed to the dispatching user). This package splits those concerns: the `devin-api` server gives you everything except docs — with sessions attributed to *you* — and the `deepwiki` proxy gives you docs **only** (so it can't be confused for a delegation tool).

## Servers

- **devin-api** — the unified server. Install once; the tools it exposes depend on which API keys you supply (see below). Tools whose backing key is absent are simply not registered — nothing shows up broken.
- **deepwiki** — a read-only **proxy** to the upstream Devin MCP (`https://mcp.devin.ai/mcp`, personal key) that re-exposes ONLY `ask_question`, `read_wiki_structure`, and `read_wiki_contents`. Private repos work (it authenticates with your personal key), but session/platform tools are filtered out — there is no way to create or manage a Devin session through it. Set the upstream with `DEEPWIKI_UPSTREAM_URL` (default `https://mcp.devin.ai/mcp`) and optionally `DEVIN_ORG_ID`.

  ```json
  {
    "mcpServers": {
      "deepwiki": {
        "command": "npx",
        "args": ["-y", "-p", "@jsklan/devin-api-mcp", "deepwiki"],
        "env": { "DEVIN_PERSONAL_API_KEY": "your_personal_key_here" }
      }
    }
  }
  ```

## Credentials

The `devin-api` server takes up to two keys. Follow the [Devin API authentication guide](https://docs.devin.ai/api-reference/authentication) to generate them:

| Environment Variable | Key Prefix | Where to Get It | Unlocks |
|----------------------|------------|-----------------|---------|
| `DEVIN_PERSONAL_API_KEY` (required in practice) | `apk_user_` | Devin account settings | The core v1 tool set — sessions, knowledge, playbooks, secrets, attachments. Sessions are attributed to **you** (they appear in your own Devin dashboard). |
| `DEVIN_SERVICE_API_KEY` (optional) | `cog_` | Devin organization settings | The additional v3 Organization tool set — schedules, session insights, archive, message history, and more. Runs as a service user. |

At least one key is required. `DEVIN_API_KEY` is accepted as a fallback for the personal key (backward compatibility).

**Attribution rule:** when both keys are present, capabilities that exist in both APIs (session create/list/get, knowledge, playbooks, secrets, attachment upload) are backed by the **v1 API with your personal key**, so sessions stay user-attributed. The service key only adds the v3-exclusive tools.

## Setup

### Register with Claude Code

```bash
claude mcp add -s user -e DEVIN_PERSONAL_API_KEY=<your-personal-key> -- devin-api npx -y -p @jsklan/devin-api-mcp devin-api
```

Add `-e DEVIN_SERVICE_API_KEY=<your-service-key>` to the same command to also enable the v3 tools.

### Alternative: Install as a Claude Code plugin

1. Run `/plugin` in Claude Code
2. Go to **Marketplaces** → **+ Add Marketplace**
3. Enter `jsklan/devin-api-mcp`
4. Go to **Discover**, find **devin-api**, and install it

Make sure `DEVIN_PERSONAL_API_KEY` (and optionally `DEVIN_SERVICE_API_KEY`) is set in your environment. The plugin starts the MCP server automatically and stays up to date.

### Register with other MCP clients

Add to your MCP config (e.g. `mcp.json`):

```json
{
  "mcpServers": {
    "devin-api": {
      "command": "npx",
      "args": ["-y", "-p", "@jsklan/devin-api-mcp", "devin-api"],
      "env": {
        "DEVIN_PERSONAL_API_KEY": "your_personal_key_here",
        "DEVIN_SERVICE_API_KEY": "your_service_key_here_or_omit"
      }
    }
  }
}
```

## Tools

Which tools you get depends on which keys are set. "Key" below shows the backing API when both keys are present.

### Sessions

| Tool | Key | Description |
|------|-----|-------------|
| `create_session` | personal (v1) | Start a new Devin session with a prompt (supports playbooks, tags, knowledge, secrets, structured output) |
| `list_sessions` | personal (v1) | List recent sessions with status and metadata (filterable by tags, user) |
| `get_session` | personal (v1) | Get session details including messages and structured output |
| `send_message` | personal (v1) | Send a follow-up message to a running session |
| `gather_sessions` | personal (v1) | Poll sessions until each settles (blocked/finished/expired) or a timeout elapses — wait for dispatched work |
| `terminate_session` | personal (v1) | Stop a running session |
| `update_session_tags` | personal (v1) | Replace tags on a session |
| `delete_session` | service (v3) | Delete or archive a session |
| `get_messages` | service (v3) | Paginated session message history |
| `add_session_tags` / `replace_session_tags` / `get_session_tags` | service (v3) | Tag management |
| `get_session_insights` / `list_session_insights` / `generate_session_insights` | service (v3) | AI-generated session insights |
| `get_session_attachments` | service (v3) | List a session's attachments |
| `archive_session` | service (v3) | Archive a session |

### Knowledge, Playbooks, Secrets, Attachments

| Tool | Key | Description |
|------|-----|-------------|
| `list_knowledge` / `create_knowledge` / `update_knowledge` / `delete_knowledge` | personal (v1) | Knowledge entries teach Devin domain-specific info |
| `list_playbooks` / `get_playbook` / `create_playbook` / `update_playbook` / `delete_playbook` | personal (v1) | Reusable instruction sets for sessions |
| `list_secrets` / `create_secret` / `delete_secret` | personal (v1) | Secret metadata and management (values never returned) |
| `upload_attachment` | personal (v1) | Upload a file for use in session prompts |
| `get_attachment` | service (v3) | Get an attachment's download URL |

### Schedules (service key only)

| Tool | Description |
|------|-------------|
| `list_schedules` | List scheduled Devin sessions |
| `get_schedule` | Get schedule details |
| `create_schedule` | Create a recurring or one-time scheduled session |
| `update_schedule` | Update an existing schedule |
| `delete_schedule` | Delete a schedule |

With only the personal key you get 20 tools; with only the service key, 33 (the v3 variants of everything above except `terminate_session`, `update_session_tags`, and `gather_sessions`); with both, 36.

## Migrating from `devin-api-v1` / `devin-api-v3` (< 1.0.0)

The two servers were unified in 1.0.0. The old `devin-api-v1` and `devin-api-v3` bin names still work as **deprecated aliases** — both now launch the unified server, which gates tools on whichever keys are set — but you should re-register under the single `devin-api` name:

```bash
claude mcp remove devin-api-v1
claude mcp remove devin-api-v3
claude mcp add -s user -e DEVIN_PERSONAL_API_KEY=<your-personal-key> -e DEVIN_SERVICE_API_KEY=<your-service-key> -- devin-api npx -y -p @jsklan/devin-api-mcp devin-api
```

Tool names are unchanged, so existing prompts and automations keep working. The aliases will be removed in a future major version.

## API Coverage

- The v1 tool set wraps the [Devin REST API v1](https://docs.devin.ai/api-reference/v1/overview.md).
- The v3 tool set wraps the Devin REST API v3 organization endpoints (`org_id` auto-discovered at startup via `/v3/self`). Enterprise (`/v3/enterprise/...`) and beta (`/v3beta1/...`) endpoints are intentionally excluded.

Written in TypeScript with Zod schema validation.

## License

MIT
