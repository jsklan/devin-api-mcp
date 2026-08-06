/**
 * Canonical setup & credential documentation, served by the `get_setup_docs`
 * tool. This is the single source of truth — the README intentionally carries
 * only a quickstart and points here, so keep the full detail in this file.
 */
export const SETUP_DOCS = `# devin-api MCP server — setup & credentials

A single MCP server providing full Devin API coverage (sessions, knowledge,
playbooks, secrets, schedules, attachments) plus the read-only DeepWiki
documentation tools. Which tools are registered depends on which API keys are
configured; tools whose backing key is absent are simply not registered —
nothing shows up broken.

## Credentials

Up to two keys, both optional but at least one needed for anything beyond this
tool. Generate them per the Devin API authentication guide
(https://docs.devin.ai/api-reference/authentication):

| Environment Variable | Key Prefix | Where to Get It | Unlocks |
|----------------------|------------|-----------------|---------|
| \`DEVIN_PERSONAL_API_KEY\` (recommended, required in practice) | \`apk_user_\` | Devin account settings (app.devin.ai/settings/api-keys) | The core v1 tool set — sessions, knowledge, playbooks, secrets, attachments — plus the DeepWiki docs tools (\`ask_question\`, \`read_wiki_structure\`, \`read_wiki_contents\`). Sessions are attributed to **you** (they appear in your own Devin dashboard). |
| \`DEVIN_SERVICE_API_KEY\` (optional) | \`cog_\` | Devin organization settings | The additional v3 Organization tool set — schedules, session insights, archive, message history, and more. Runs as a service user. |

\`DEVIN_API_KEY\` is accepted as a fallback for the personal key (backward
compatibility).

**Attribution rule:** when both keys are present, capabilities that exist in
both APIs (session create/list/get, knowledge, playbooks, secrets, attachment
upload) are backed by the **v1 API with the personal key**, so sessions stay
user-attributed. The service key only adds the v3-exclusive tools.

**DeepWiki tools** proxy to the upstream Devin MCP (\`https://mcp.devin.ai/mcp\`)
with the personal key, so private repos work. Optional env:
\`DEEPWIKI_UPSTREAM_URL\` overrides the upstream, \`DEVIN_ORG_ID\` sets the org
header.

## Walking a user through setup

1. Have them open app.devin.ai → Settings → API Keys and create a personal API
   key (\`apk_user_\` prefix). Never ask them to paste the key into chat — it
   goes straight into their MCP config or shell environment.
2. Optionally, an org admin can create a service key (\`cog_\` prefix) in the
   Devin organization settings for the v3 tools.
3. Register the server using one of the methods below.
4. Restart the MCP client (or reconnect the server); the full tool set appears
   once a key is present.

## Register with Claude Code

\`\`\`bash
claude mcp add -s user -e DEVIN_PERSONAL_API_KEY=<your-personal-key> -- devin-api npx -y -p @jsklan/devin-api-mcp devin-api
\`\`\`

Add \`-e DEVIN_SERVICE_API_KEY=<your-service-key>\` to the same command to also
enable the v3 tools.

## Alternative: install as a Claude Code plugin

1. Run \`/plugin\` in Claude Code
2. Go to **Marketplaces** → **+ Add Marketplace**
3. Enter \`jsklan/devin-api-mcp\`
4. Go to **Discover**, find **devin-api**, and install it

Set \`DEVIN_PERSONAL_API_KEY\` (and optionally \`DEVIN_SERVICE_API_KEY\`) in the
environment Claude Code runs in. The plugin starts the MCP server automatically
and stays up to date. Without keys the server runs in setup mode (only
\`get_setup_docs\` registered) instead of failing.

## Register with other MCP clients

**Codex CLI:**

\`\`\`bash
codex mcp add devin-api --env DEVIN_PERSONAL_API_KEY=<your-personal-key> -- npx -y -p @jsklan/devin-api-mcp devin-api
\`\`\`

Add \`--env DEVIN_SERVICE_API_KEY=<your-service-key>\` before the \`--\` to also
enable the v3 tools. Equivalent \`~/.codex/config.toml\` entry:

\`\`\`toml
[mcp_servers.devin-api]
command = "npx"
args = ["-y", "-p", "@jsklan/devin-api-mcp", "devin-api"]
env = { "DEVIN_PERSONAL_API_KEY" = "your_personal_key_here" }
\`\`\`

**Gemini CLI:**

\`\`\`bash
gemini mcp add -e DEVIN_PERSONAL_API_KEY=<your-personal-key> devin-api npx -y -p @jsklan/devin-api-mcp devin-api
\`\`\`

Add a second \`-e DEVIN_SERVICE_API_KEY=<your-service-key>\` to also enable the
v3 tools.

**VS Code (Copilot agent mode)** — note the config shape differs from other
clients: a \`servers\` key (not \`mcpServers\`) with an explicit \`type\`. Add to
\`.vscode/mcp.json\` (per-project) or the user-level \`mcp.json\`:

\`\`\`json
{
  "servers": {
    "devin-api": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "-p", "@jsklan/devin-api-mcp", "devin-api"],
      "env": {
        "DEVIN_PERSONAL_API_KEY": "your_personal_key_here"
      }
    }
  }
}
\`\`\`

**JSON-config clients** (Cursor, Windsurf, Claude Desktop, Cline, Roo Code,
etc.) — add to the client's MCP config (e.g. \`mcp.json\`):

\`\`\`json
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
\`\`\`

## Migrating from older versions

- **< 1.1.0 separate \`deepwiki\` server:** the DeepWiki docs tools are now part
  of the unified \`devin-api\` server (registered whenever the personal key is
  set). Remove the separate \`deepwiki\` entry from your MCP config; the
  standalone \`deepwiki\` bin remains as a deprecated alias.
- **< 1.0.0 \`devin-api-v1\` / \`devin-api-v3\`:** unified into \`devin-api\` in
  1.0.0. The old bin names still launch the unified server but are deprecated —
  re-register under \`devin-api\`. Tool names are unchanged.
`
