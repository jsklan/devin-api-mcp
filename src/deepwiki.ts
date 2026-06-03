#!/usr/bin/env node

/**
 * deepwiki — a documentation-only proxy MCP server.
 *
 * Connects as an MCP client to the upstream Devin MCP server
 * (https://mcp.devin.ai/mcp, authenticated with a personal apk_user_ key so
 * private repos work) and re-exposes ONLY the read-only DeepWiki tools:
 *
 *   - ask_question
 *   - read_wiki_structure
 *   - read_wiki_contents
 *
 * Everything else the upstream exposes (session create/interact, knowledge,
 * playbooks, schedules, …) is intentionally NOT forwarded. By construction
 * there is no way to create or manage a Devin session through this server —
 * those go through the `devin` CLI. This keeps the two concerns separate:
 * Devin = remote delegation target (CLI), DeepWiki = read-only arch/design
 * expert (this MCP).
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

const UPSTREAM_URL = process.env.DEEPWIKI_UPSTREAM_URL || 'https://mcp.devin.ai/mcp'

/** The only tools this proxy will ever surface or forward. */
const ALLOWED_TOOLS = new Set(['ask_question', 'read_wiki_structure', 'read_wiki_contents'])

function getApiKey(): string {
	const key = process.env.DEVIN_PERSONAL_API_KEY || process.env.DEVIN_API_KEY
	if (!key) {
		throw new Error(
			'DEVIN_PERSONAL_API_KEY environment variable is required. ' +
				'Get your personal key (apk_user_ prefix) from app.devin.ai/settings/api-keys.',
		)
	}
	return key
}

function upstreamHeaders(): Record<string, string> {
	const headers: Record<string, string> = { Authorization: `Bearer ${getApiKey()}` }
	if (process.env.DEVIN_ORG_ID) {
		headers['X-Org-Id'] = process.env.DEVIN_ORG_ID
	}
	return headers
}

// Lazily connect to the upstream server and memoize the client. This way the
// proxy still starts (and reports clean errors per-call) even if the upstream
// is briefly unreachable at launch.
let upstreamPromise: Promise<Client> | undefined

function getUpstream(): Promise<Client> {
	if (!upstreamPromise) {
		upstreamPromise = (async () => {
			const client = new Client({ name: 'deepwiki-proxy', version: '0.1.0' }, { capabilities: {} })
			const transport = new StreamableHTTPClientTransport(new URL(UPSTREAM_URL), {
				requestInit: { headers: upstreamHeaders() },
			})
			try {
				await client.connect(transport)
			} catch (err) {
				// Reset so the next call retries the connection.
				upstreamPromise = undefined
				throw err
			}
			return client
		})()
	}
	return upstreamPromise
}

const server = new Server(
	{ name: 'deepwiki', version: '0.1.0' },
	{
		capabilities: { tools: {} },
		instructions:
			'DeepWiki — read-only AI documentation expert for GitHub repositories. ' +
			'Use for architecture/design questions: how a repo works, where something is defined, ' +
			'an overview of an unfamiliar codebase. ' +
			'Tools: ask_question (narrow questions — cheapest), read_wiki_structure (list doc topics), ' +
			'read_wiki_contents (full docs). ' +
			'This server is READ-ONLY and CANNOT create, manage, or interact with Devin sessions — ' +
			'for delegating work to Devin, use the `devin` CLI instead.',
	},
)

server.setRequestHandler(ListToolsRequestSchema, async () => {
	const upstream = await getUpstream()
	const { tools } = await upstream.listTools()
	return { tools: tools.filter((t) => ALLOWED_TOOLS.has(t.name)) }
})

server.setRequestHandler(CallToolRequestSchema, async (request) => {
	const { name, arguments: args } = request.params
	if (!ALLOWED_TOOLS.has(name)) {
		return {
			content: [
				{
					type: 'text' as const,
					text:
						`Tool '${name}' is not available through the deepwiki proxy. ` +
						'This server only exposes read-only documentation tools ' +
						'(ask_question, read_wiki_structure, read_wiki_contents). ' +
						'To create or manage a Devin session, use the `devin` CLI.',
				},
			],
			isError: true,
		}
	}
	const upstream = await getUpstream()
	return (await upstream.callTool({ name, arguments: args ?? {} })) as Awaited<ReturnType<typeof upstream.callTool>>
})

const transport = new StdioServerTransport()
await server.connect(transport)
