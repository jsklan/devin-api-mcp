import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { registerDeepwikiTools } from './deepwiki/tools.js'
import { type DevinCredentials, gatedServer, resolveCredentials, type ToolBacking } from './gating.js'
import { SETUP_DOCS } from './setup-docs.js'
import { registerV1Tools } from './v1/tools.js'
import { registerAttachmentTools } from './v3/attachments.js'
import { registerKnowledgeTools } from './v3/knowledge.js'
import { registerPlaybookTools } from './v3/playbooks.js'
import { registerScheduleTools } from './v3/schedules.js'
import { registerSecretTools } from './v3/secrets.js'
import { registerSessionTools } from './v3/sessions.js'

export const SERVER_VERSION = '1.1.0'

export interface BuiltServer {
	server: McpServer
	creds: DevinCredentials
	tools: Map<string, ToolBacking>
}

function buildInstructions(creds: DevinCredentials): string {
	if (!creds.personalKey && !creds.serviceKey) {
		return (
			'Unified Devin API server, currently in SETUP MODE: no API keys are configured, so only the ' +
			'get_setup_docs tool is registered. Call get_setup_docs and walk the user through obtaining and ' +
			'configuring their Devin API keys — once a key is set and the server restarts, the full tool set ' +
			'(sessions, knowledge, playbooks, secrets, schedules, attachments, DeepWiki docs) becomes available.'
		)
	}
	const parts = [
		'Unified Devin API server. Manage Devin sessions (create, list, message, gather, terminate, tag), ' +
			'knowledge, playbooks, secrets, and attachments via the Devin REST API.',
	]
	if (creds.personalKey) {
		parts.push('Core tools use the v1 API with a personal key, so sessions are attributed to the dispatching user.')
		parts.push(
			'DeepWiki documentation tools (ask_question, read_wiki_structure, read_wiki_contents) are also ' +
				'available: read-only, AI-powered docs lookup for GitHub repositories — use them for ' +
				'architecture/design questions about a repo, never for delegating work (that is create_session).',
		)
	}
	if (creds.serviceKey) {
		parts.push(
			'v3 Organization API tools are also available (schedules, session insights, archive, message history), ' +
				'authenticated as a service user.',
		)
	}
	parts.push(
		'For setup, credential, and configuration documentation (e.g. to enable missing tool sets), call get_setup_docs.',
	)
	return parts.join(' ')
}

/**
 * Assemble the unified server based on which credentials are present:
 * - DEVIN_PERSONAL_API_KEY (or DEVIN_API_KEY): registers the v1 tool set and
 *   the DeepWiki docs proxy tools.
 * - DEVIN_SERVICE_API_KEY: registers the v3 tool set.
 * When both are present, overlapping tool names are backed by v1 (personal key)
 * so sessions stay user-attributed; v3 contributes only its additional tools.
 * Tools whose backing key is absent are not registered at all.
 * get_setup_docs is always registered — with no keys at all the server runs in
 * "setup mode" exposing only it, so a fresh install can self-document.
 *
 * Pure assembly — no network calls (v3 org discovery happens in the entry point).
 */
export function buildServer(env: Record<string, string | undefined> = process.env): BuiltServer {
	const creds = resolveCredentials(env)
	const tools = new Map<string, ToolBacking>()

	const server = new McpServer(
		{
			name: 'devin-api',
			version: SERVER_VERSION,
		},
		{
			instructions: buildInstructions(creds),
		},
	)

	if (creds.personalKey) {
		registerV1Tools(gatedServer(server, tools, 'v1'))
		registerDeepwikiTools(gatedServer(server, tools, 'docs'))
	}
	if (creds.serviceKey) {
		const v3 = gatedServer(server, tools, 'v3')
		registerSessionTools(v3)
		registerKnowledgeTools(v3)
		registerPlaybookTools(v3)
		registerSecretTools(v3)
		registerScheduleTools(v3)
		registerAttachmentTools(v3)
	}

	gatedServer(server, tools, 'setup').tool(
		'get_setup_docs',
		'Get setup and credential documentation for this server: how to obtain Devin API keys, how to ' +
			'configure them for Claude Code or any MCP client, and which tool sets each key unlocks. ' +
			'Call this when expected tools are missing or when helping the user set up or change credentials.',
		{},
		async () => ({ content: [{ type: 'text' as const, text: SETUP_DOCS }] }),
	)

	return { server, creds, tools }
}
