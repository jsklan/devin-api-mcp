import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import { callUpstreamTool } from './shared.js'

/**
 * DeepWiki documentation tools, proxied to the upstream Devin MCP server
 * (mcp.devin.ai, authenticated with the personal key so private repos work).
 * Schemas mirror the upstream tools exactly; calls are forwarded verbatim.
 * Only these three read-only tools are ever forwarded — the upstream's
 * session/platform tools are unreachable through this server's proxy path.
 */
export function registerDeepwikiTools(server: McpServer): void {
	server.tool(
		'ask_question',
		'Ask any question about a GitHub repository and get an AI-powered, context-grounded response. ' +
			'Read-only documentation lookup — cheapest way to answer a narrow question about how a repo works.',
		{
			repoName: z
				.union([z.string(), z.array(z.string())])
				.describe('GitHub repository or list of repositories (max 10) in owner/repo format.'),
			question: z.string().describe('The question to ask about the repository.'),
		},
		async (params) => (await callUpstreamTool('ask_question', params)) as CallToolResult,
	)

	server.tool(
		'read_wiki_structure',
		'Get a list of documentation topics for a GitHub repository.',
		{
			repoName: z.string().describe('GitHub repository in owner/repo format (e.g. "facebook/react").'),
		},
		async (params) => (await callUpstreamTool('read_wiki_structure', params)) as CallToolResult,
	)

	server.tool(
		'read_wiki_contents',
		'View documentation about a GitHub repository.',
		{
			repoName: z.string().describe('GitHub repository in owner/repo format (e.g. "facebook/react").'),
		},
		async (params) => (await callUpstreamTool('read_wiki_contents', params)) as CallToolResult,
	)
}
