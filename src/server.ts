import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { type DevinCredentials, gatedServer, resolveCredentials, type ToolBacking } from './gating.js'
import { registerV1Tools } from './v1/tools.js'
import { registerAttachmentTools } from './v3/attachments.js'
import { registerKnowledgeTools } from './v3/knowledge.js'
import { registerPlaybookTools } from './v3/playbooks.js'
import { registerScheduleTools } from './v3/schedules.js'
import { registerSecretTools } from './v3/secrets.js'
import { registerSessionTools } from './v3/sessions.js'

export const SERVER_VERSION = '1.0.0'

export interface BuiltServer {
	server: McpServer
	creds: DevinCredentials
	tools: Map<string, ToolBacking>
}

function buildInstructions(creds: DevinCredentials): string {
	const parts = [
		'Unified Devin API server. Manage Devin sessions (create, list, message, gather, terminate, tag), ' +
			'knowledge, playbooks, secrets, and attachments via the Devin REST API.',
	]
	if (creds.personalKey) {
		parts.push('Core tools use the v1 API with a personal key, so sessions are attributed to the dispatching user.')
	}
	if (creds.serviceKey) {
		parts.push(
			'v3 Organization API tools are also available (schedules, session insights, archive, message history), ' +
				'authenticated as a service user.',
		)
	}
	parts.push(
		"Do NOT use this server for documentation queries or asking questions about repositories — those use the separate DeepWiki 'devin' MCP server.",
	)
	return parts.join(' ')
}

/**
 * Assemble the unified server based on which credentials are present:
 * - DEVIN_PERSONAL_API_KEY (or DEVIN_API_KEY): registers the v1 tool set.
 * - DEVIN_SERVICE_API_KEY: registers the v3 tool set.
 * When both are present, overlapping tool names are backed by v1 (personal key)
 * so sessions stay user-attributed; v3 contributes only its additional tools.
 * Tools whose backing key is absent are not registered at all.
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

	return { server, creds, tools }
}
