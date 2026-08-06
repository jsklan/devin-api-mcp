import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveCredentials } from '../dist/gating.js'

test('resolveCredentials: both keys absent', () => {
	const creds = resolveCredentials({})
	assert.equal(creds.personalKey, undefined)
	assert.equal(creds.serviceKey, undefined)
})

test('resolveCredentials: empty strings count as absent', () => {
	const creds = resolveCredentials({
		DEVIN_PERSONAL_API_KEY: '',
		DEVIN_SERVICE_API_KEY: '',
		DEVIN_API_KEY: '  ',
	})
	assert.equal(creds.personalKey, undefined)
	assert.equal(creds.serviceKey, undefined)
})

test('resolveCredentials: DEVIN_API_KEY is a fallback for the personal key', () => {
	const creds = resolveCredentials({ DEVIN_API_KEY: 'apk_legacy' })
	assert.equal(creds.personalKey, 'apk_legacy')
	assert.equal(creds.serviceKey, undefined)
})

test('resolveCredentials: DEVIN_PERSONAL_API_KEY wins over DEVIN_API_KEY', () => {
	const creds = resolveCredentials({
		DEVIN_PERSONAL_API_KEY: 'apk_primary',
		DEVIN_API_KEY: 'apk_legacy',
	})
	assert.equal(creds.personalKey, 'apk_primary')
})

test('resolveCredentials: both keys present', () => {
	const creds = resolveCredentials({
		DEVIN_PERSONAL_API_KEY: 'apk_user_abc',
		DEVIN_SERVICE_API_KEY: 'cog_def',
	})
	assert.equal(creds.personalKey, 'apk_user_abc')
	assert.equal(creds.serviceKey, 'cog_def')
})
