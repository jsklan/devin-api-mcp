import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

export const UPSTREAM_URL = process.env.DEEPWIKI_UPSTREAM_URL || 'https://mcp.devin.ai/mcp'

/** The only upstream tools this package will ever surface or forward. */
export const DEEPWIKI_TOOLS = new Set(['ask_question', 'read_wiki_structure', 'read_wiki_contents'])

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
// server still starts (and reports clean errors per-call) even if the upstream
// is briefly unreachable at launch.
let upstreamPromise: Promise<Client> | undefined

export function getUpstream(): Promise<Client> {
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

/** Forward a DeepWiki tool call to the upstream Devin MCP server. */
export async function callUpstreamTool(name: string, args: Record<string, unknown>) {
	const upstream = await getUpstream()
	return (await upstream.callTool({ name, arguments: args })) as Awaited<ReturnType<typeof upstream.callTool>>
}
