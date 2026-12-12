// Talks to the AI provider. Only this file knows how each provider's API looks.
// The API key is read here on the server and never sent to the browser.
const TIMEOUT_MS = 25_000

export class AiUnavailableError extends Error {}

async function post(url, headers, body) {
  let response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    throw new AiUnavailableError(error.name === 'TimeoutError' ? 'timeout' : 'network')
  }
  // The response body is not logged or returned: it could echo parts of the request.
  if (!response.ok) throw new AiUnavailableError(`http ${response.status}`)
  try {
    return await response.json()
  } catch {
    throw new AiUnavailableError('bad response')
  }
}

const adapters = {
  async anthropic({ apiKey, model, baseUrl }, { system, user }) {
    const data = await post(
      `${baseUrl ?? 'https://api.anthropic.com'}/v1/messages`,
      { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      { model, max_tokens: 700, system, messages: [{ role: 'user', content: user }] },
    )
    return (data.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')
  },
  // Works with OpenAI and with providers that offer the same "chat completions" interface.
  async openai({ apiKey, model, baseUrl }, { system, user }) {
    const data = await post(
      `${baseUrl ?? 'https://api.openai.com/v1'}/chat/completions`,
      { Authorization: `Bearer ${apiKey}` },
      { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] },
    )
    return data.choices?.[0]?.message?.content ?? ''
  },
}

/** Returns the model's text, or throws AiUnavailableError. */
export async function complete(ai, prompt) {
  const text = await adapters[ai.provider](ai, prompt)
  if (typeof text !== 'string' || !text.trim()) throw new AiUnavailableError('empty answer')
  return text.trim()
}
