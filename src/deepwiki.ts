#!/usr/bin/env node

/**
 * deepwiki — DEPRECATED standalone documentation-only proxy MCP server.
 *
 * As of 1.1.0 the DeepWiki tools (ask_question, read_wiki_structure,
 * read_wiki_contents) are part of the unified `devin-api` server, registered
 * whenever DEVIN_PERSONAL_API_KEY is set. This bin is kept as a back-compat
 * alias for configs that still register a separate `deepwiki` server; it will
 * be removed in a future major version.
 *
 * It connects as an MCP client to the upstream Devin MCP server
 * (https://mcp.devin.ai/mcp, personal apk_user_ key so private repos work)
 * and re-exposes ONLY the read-only DeepWiki tools. Session/platform tools
 * are filtered out by construction.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { callUpstreamTool, DEEPWIKI_TOOLS, getUpstream } from './deepwiki/shared.js'

console.error(
	'[deepwiki] The standalone "deepwiki" server is deprecated — the same docs tools are part of the ' +
		'unified "devin-api" server whenever DEVIN_PERSONAL_API_KEY is set. Remove this entry from your ' +
		'MCP config and register "devin-api" instead.',
)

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
	return { tools: tools.filter((t) => DEEPWIKI_TOOLS.has(t.name)) }
})

server.setRequestHandler(CallToolRequestSchema, async (request) => {
	const { name, arguments: args } = request.params
	if (!DEEPWIKI_TOOLS.has(name)) {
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
	return await callUpstreamTool(name, args ?? {})
})

const transport = new StdioServerTransport()
await server.connect(transport)
