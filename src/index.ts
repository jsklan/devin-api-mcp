#!/usr/bin/env node

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { buildServer } from './server.js'
import { initOrgContext } from './v3/shared.js'

const { server, creds, tools } = buildServer(process.env)

if (!creds.personalKey && !creds.serviceKey) {
	console.error(
		'[devin-api] No API key found — starting in setup mode (only get_setup_docs is registered). ' +
			'Set DEVIN_PERSONAL_API_KEY (apk_ prefix, from your Devin account settings) for the core v1 tool set ' +
			'and DeepWiki docs tools, and/or DEVIN_SERVICE_API_KEY (cog_ prefix, from your Devin org settings) ' +
			'for the v3 organization tool set. DEVIN_API_KEY is accepted as a fallback for the personal key.',
	)
}

if (creds.serviceKey) {
	try {
		const orgId = await initOrgContext()
		console.error(`[devin-api] v3 tools enabled for org: ${orgId}`)
	} catch (err) {
		console.error(`[devin-api] ${err instanceof Error ? err.message : String(err)}`)
		process.exit(1)
	}
}

const backingCounts = { v1: 0, v3: 0, docs: 0, setup: 0 }
for (const backing of tools.values()) {
	backingCounts[backing]++
}
console.error(
	`[devin-api] ${tools.size} tools registered ` +
		`(v1: ${backingCounts.v1}, v3: ${backingCounts.v3}, docs: ${backingCounts.docs}, setup: ${backingCounts.setup})`,
)

const transport = new StdioServerTransport()
await server.connect(transport)
