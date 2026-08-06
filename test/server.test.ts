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

// The tools map is our own bookkeeping — cross-check it against the names the
// McpServer actually has registered.
function actualToolNames(server: unknown): Set<string> {
	const registered = (server as { _registeredTools?: Record<string, unknown> })._registeredTools
	assert.ok(registered, 'expected McpServer._registeredTools to be accessible')
	return new Set(Object.keys(registered))
}

test('no keys: no tools registered', () => {
	const { tools, server } = buildServer({})
	assert.equal(tools.size, 0)
	assert.equal(actualToolNames(server).size, 0)
})

test('personal key only: full v1 set, no v3 tools', () => {
	const { tools, server } = buildServer({ DEVIN_PERSONAL_API_KEY: 'apk_user_test' })

	for (const name of [...V1_ONLY_TOOLS, ...OVERLAPPING_TOOLS]) {
		assert.equal(tools.get(name), 'v1', `${name} should be registered and v1-backed`)
	}
	for (const name of V3_ONLY_TOOLS) {
		assert.ok(!tools.has(name), `${name} should be absent without a service key`)
	}
	assert.equal(tools.size, V1_ONLY_TOOLS.length + OVERLAPPING_TOOLS.length)
	assert.deepEqual(actualToolNames(server), new Set(tools.keys()))
})

test('DEVIN_API_KEY fallback registers the v1 set', () => {
	const { tools } = buildServer({ DEVIN_API_KEY: 'apk_legacy' })
	assert.equal(tools.get('create_session'), 'v1')
	assert.equal(tools.size, V1_ONLY_TOOLS.length + OVERLAPPING_TOOLS.length)
})

test('service key only: full v3 set, no v1-only tools', () => {
	const { tools, server } = buildServer({ DEVIN_SERVICE_API_KEY: 'cog_test' })

	for (const name of [...V3_ONLY_TOOLS, ...OVERLAPPING_TOOLS]) {
		assert.equal(tools.get(name), 'v3', `${name} should be registered and v3-backed`)
	}
	for (const name of V1_ONLY_TOOLS) {
		assert.ok(!tools.has(name), `${name} should be absent without a personal key`)
	}
	assert.equal(tools.size, V3_ONLY_TOOLS.length + OVERLAPPING_TOOLS.length)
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
	assert.equal(tools.size, V1_ONLY_TOOLS.length + OVERLAPPING_TOOLS.length + V3_ONLY_TOOLS.length)
	assert.deepEqual(actualToolNames(server), new Set(tools.keys()))
})

test('empty-string env values register nothing', () => {
	const { tools } = buildServer({ DEVIN_PERSONAL_API_KEY: '', DEVIN_SERVICE_API_KEY: '' })
	assert.equal(tools.size, 0)
})
