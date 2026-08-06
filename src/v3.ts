#!/usr/bin/env node

// Deprecated alias kept for back-compat: the v1 and v3 servers were unified
// into a single `devin-api` server in 1.0.0.
console.error(
	'[devin-api] The "devin-api-v3" entry point is deprecated — use "devin-api" instead. ' +
		'It exposes the same v3 tools when DEVIN_SERVICE_API_KEY is set (plus v1 tools when DEVIN_PERSONAL_API_KEY is set).',
)

await import('./index.js')
