import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildServer } from '../dist/server.js'

const V1_ONLY_TOOLS = ['terminate_session', 'update_session_tags', 'gather_sessions']

const OVERLAPPING_TOOLS = [
	'create_session',
	'list_sessions',
	'get_session',
	'send_message',
	'list_knowledge',
	'create_knowledge',
	'update_knowledge',
	'delete_knowledge',
	'list_playbooks',
	'get_playbook',
	'create_playbook',
	'update_playbook',
	'delete_playbook',
	'list_secrets',
	'create_secret',
	'delete_secret',
	'upload_attachment',
]

const V3_ONLY_TOOLS = [
	'delete_session',
	'get_messages',
	'add_session_tags',
	'replace_session_tags',
	'get_session_tags',
	'get_session_insights',
	'list_session_insights',
	'generate_session_insights',
	'get_session_attachments',
	'archive_session',
	'list_schedules',
	'create_schedule',
	'get_schedule',
	'update_schedule',
	'delete_schedule',
	'get_attachment',
]

// DeepWiki docs proxy tools — registered alongside the v1 set (personal key).
const DOCS_TOOLS = ['ask_question', 'read_wiki_structure', 'read_wiki_contents']

// Always registered, even with no keys (setup mode).
const SETUP_TOOLS = ['get_setup_docs']

// The tools map is our own bookkeeping — cross-check it against the names the
// McpServer actually has registered.
function actualToolNames(server: unknown): Set<string> {
	const registered = (server as { _registeredTools?: Record<string, unknown> })._registeredTools
	assert.ok(registered, 'expected McpServer._registeredTools to be accessible')
	return new Set(Object.keys(registered))
}

test('no keys: setup mode — only get_setup_docs registered', () => {
	const { tools, server } = buildServer({})
	assert.deepEqual([...tools.keys()], SETUP_TOOLS)
	assert.equal(tools.get('get_setup_docs'), 'setup')
	assert.deepEqual(actualToolNames(server), new Set(SETUP_TOOLS))
})

test('personal key only: full v1 set plus docs tools, no v3 tools', () => {
	const { tools, server } = buildServer({ DEVIN_PERSONAL_API_KEY: 'apk_user_test' })

	for (const name of [...V1_ONLY_TOOLS, ...OVERLAPPING_TOOLS]) {
		assert.equal(tools.get(name), 'v1', `${name} should be registered and v1-backed`)
	}
	for (const name of DOCS_TOOLS) {
		assert.equal(tools.get(name), 'docs', `${name} should be registered and docs-backed`)
	}
	for (const name of V3_ONLY_TOOLS) {
		assert.ok(!tools.has(name), `${name} should be absent without a service key`)
	}
	assert.equal(
		tools.size,
		V1_ONLY_TOOLS.length + OVERLAPPING_TOOLS.length + DOCS_TOOLS.length + SETUP_TOOLS.length,
	)
	assert.deepEqual(actualToolNames(server), new Set(tools.keys()))
})

test('DEVIN_API_KEY fallback registers the v1 set and docs tools', () => {
	const { tools } = buildServer({ DEVIN_API_KEY: 'apk_legacy' })
	assert.equal(tools.get('create_session'), 'v1')
	assert.equal(tools.get('ask_question'), 'docs')
	assert.equal(
		tools.size,
		V1_ONLY_TOOLS.length + OVERLAPPING_TOOLS.length + DOCS_TOOLS.length + SETUP_TOOLS.length,
	)
})

test('service key only: full v3 set, no v1-only or docs tools', () => {
	const { tools, server } = buildServer({ DEVIN_SERVICE_API_KEY: 'cog_test' })

	for (const name of [...V3_ONLY_TOOLS, ...OVERLAPPING_TOOLS]) {
		assert.equal(tools.get(name), 'v3', `${name} should be registered and v3-backed`)
	}
	for (const name of [...V1_ONLY_TOOLS, ...DOCS_TOOLS]) {
		assert.ok(!tools.has(name), `${name} should be absent without a personal key`)
	}
	assert.equal(tools.size, V3_ONLY_TOOLS.length + OVERLAPPING_TOOLS.length + SETUP_TOOLS.length)
	assert.deepEqual(actualToolNames(server), new Set(tools.keys()))
})

test('both keys: overlapping tools are v1-backed, v3 contributes only its extras', () => {
	const { tools, server } = buildServer({
		DEVIN_PERSONAL_API_KEY: 'apk_user_test',
		DEVIN_SERVICE_API_KEY: 'cog_test',
	})

	for (const name of OVERLAPPING_TOOLS) {
		assert.equal(tools.get(name), 'v1', `${name} should stay v1-backed (user attribution)`)
	}
	for (const name of V1_ONLY_TOOLS) {
		assert.equal(tools.get(name), 'v1')
	}
	for (const name of V3_ONLY_TOOLS) {
		assert.equal(tools.get(name), 'v3', `${name} should be v3-backed`)
	}
	for (const name of DOCS_TOOLS) {
		assert.equal(tools.get(name), 'docs')
	}
	assert.equal(
		tools.size,
		V1_ONLY_TOOLS.length +
			OVERLAPPING_TOOLS.length +
			V3_ONLY_TOOLS.length +
			DOCS_TOOLS.length +
			SETUP_TOOLS.length,
	)
	assert.deepEqual(actualToolNames(server), new Set(tools.keys()))
})

test('empty-string env values register only the setup tool', () => {
	const { tools } = buildServer({ DEVIN_PERSONAL_API_KEY: '', DEVIN_SERVICE_API_KEY: '' })
	assert.deepEqual([...tools.keys()], SETUP_TOOLS)
})

test('get_setup_docs returns the setup documentation', async () => {
	const { server } = buildServer({})
	const registered = (
		server as unknown as {
			_registeredTools: Record<string, { handler: (args: unknown, extra: unknown) => Promise<unknown> }>
		}
	)._registeredTools
	const result = (await registered.get_setup_docs.handler({}, {})) as {
		content: Array<{ type: string; text: string }>
	}
	assert.match(result.content[0].text, /DEVIN_PERSONAL_API_KEY/)
	assert.match(result.content[0].text, /claude mcp add/)
})
