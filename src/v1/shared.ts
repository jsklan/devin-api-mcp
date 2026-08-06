const API_BASE = 'https://api.devin.ai'

export function getApiKey(): string {
	const key = process.env.DEVIN_PERSONAL_API_KEY || process.env.DEVIN_API_KEY
	if (!key) {
		throw new Error(
			'DEVIN_PERSONAL_API_KEY environment variable is required. ' + 'Get your key from your Devin account settings.',
		)
	}
	return key
}

interface FetchOptions {
	method?: string
	body?: Record<string, unknown>
	query?: Record<string, string | number | boolean | undefined | null>
}

export async function devinFetch(path: string, options: FetchOptions = {}): Promise<any> {
	const { method = 'GET', body, query } = options
	let url = `${API_BASE}${path}`
	if (query) {
		const params = new URLSearchParams()
		for (const [k, v] of Object.entries(query)) {
			if (v !== undefined && v !== null && v !== '') {
				params.append(k, String(v))
			}
		}
		const qs = params.toString()
		if (qs) {
			url += `?${qs}`
		}
	}

	const headers: Record<string, string> = { Authorization: `Bearer ${getApiKey()}` }
	if (body) {
		headers['Content-Type'] = 'application/json'
	}

	const res = await fetch(url, {
		method,
		headers,
		...(body ? { body: JSON.stringify(body) } : {}),
	})

	if (!res.ok) {
		const text = await res.text()
		throw new Error(`Devin API ${method} ${path} returned ${res.status}: ${text}`)
	}

	if (res.status === 204) {
		return null
	}
	return res.json()
}

export async function devinFetchFormData(path: string, formData: FormData): Promise<any> {
	const res = await fetch(`${API_BASE}${path}`, {
		method: 'POST',
		headers: { Authorization: `Bearer ${getApiKey()}` },
		body: formData,
	})

	if (!res.ok) {
		const text = await res.text()
		throw new Error(`Devin API POST ${path} returned ${res.status}: ${text}`)
	}

	// The attachments endpoint may return a plain string URL or JSON
	const text = await res.text()
	try {
		return JSON.parse(text)
	} catch {
		return text
	}
}

export async function devinFetchRaw(path: string, searchParams: URLSearchParams): Promise<any> {
	const qs = searchParams.toString()
	const url = `${API_BASE}${path}${qs ? `?${qs}` : ''}`
	const res = await fetch(url, {
		headers: { Authorization: `Bearer ${getApiKey()}` },
	})
	if (!res.ok) {
		const text = await res.text()
		throw new Error(`Devin API GET ${path} returned ${res.status}: ${text}`)
	}
	return res.json()
}

export interface Session {
	session_id: string
	status_enum?: string
	status?: string
	title?: string
	created_at: string
	requesting_user_email?: string
	pull_request?: { url?: string }
	url?: string
	tags?: string[]
}

export function formatSession(s: Session): string {
	const parts = [
		`Session: ${s.session_id}`,
		`Status: ${s.status_enum || s.status}`,
		`Title: ${s.title || '(untitled)'}`,
		`Created: ${s.created_at}`,
		`User: ${s.requesting_user_email || 'unknown'}`,
	]
	if (s.pull_request?.url) {
		parts.push(`PR: ${s.pull_request.url}`)
	}
	if (s.url) {
		parts.push(`URL: ${s.url}`)
	}
	if (s.tags?.length) {
		parts.push(`Tags: ${s.tags.join(', ')}`)
	}
	return parts.join('\n')
}
