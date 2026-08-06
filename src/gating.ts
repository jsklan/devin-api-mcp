import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'

export type ToolBacking = 'v1' | 'v3' | 'docs' | 'setup'

export interface DevinCredentials {
	personalKey: string | undefined
	serviceKey: string | undefined
}

// Empty strings count as absent — plugin env expansion can pass "" for unset vars.
export function resolveCredentials(env: Record<string, string | undefined>): DevinCredentials {
	const personalKey = env.DEVIN_PERSONAL_API_KEY?.trim() || env.DEVIN_API_KEY?.trim() || undefined
	const serviceKey = env.DEVIN_SERVICE_API_KEY?.trim() || undefined
	return { personalKey, serviceKey }
}

/**
 * Wrap an McpServer so that duplicate tool names are silently skipped instead of
 * throwing. Registration order determines the winner: v1 tools are registered
 * first so overlapping capabilities stay backed by the personal key (sessions
 * remain user-attributed). `registered` records which API backs each tool.
 */
export function gatedServer(server: McpServer, registered: Map<string, ToolBacking>, backing: ToolBacking): McpServer {
	return new Proxy(server, {
		get(target, prop) {
			if (prop === 'tool') {
				return (...args: unknown[]) => {
					const name = args[0] as string
					if (registered.has(name)) {
						return undefined
					}
					registered.set(name, backing)
					return (target.tool as (...a: unknown[]) => unknown).apply(target, args)
				}
			}
			const value = Reflect.get(target, prop, target)
			return typeof value === 'function' ? value.bind(target) : value
		},
	})
}
