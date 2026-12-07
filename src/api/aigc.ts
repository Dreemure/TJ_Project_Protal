import { applyDpopProof } from '@/utils/sign'
import { tryRefreshToken } from '@/utils/refreshToken'
import { getApiHost } from '@/config/proxy'
import { TOKEN_NAME } from '@/config/global'
const host = getApiHost()

export interface AiSession {
  id: string
  title: string
  updatedAt: number
}
export interface AiMessage {
  id?: string
  role: string
  content: string
  references?: AiReference[]
  feedback?: AiVote
}
export interface AiReference {
  title: string
  source: string
  version: number
  chunk: number
  text: string
}
export type AiVote = 'up' | 'down' | 'report' | 'clear'
export interface AiEvent {
  eventType: 'data' | 'param' | 'error' | 'stop' | 'message' | 'references'
  eventData: unknown
}
export interface AiCourse {
  id: string | number
  name: string
  price?: number
  coverUrl?: string
}

export class AiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export async function aiFetch(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<Response> {
  const headers = new Headers(init.headers)
  const token = sessionStorage.getItem(TOKEN_NAME)
  if (token) headers.set('authorization', token)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const url = host.replace(/\/+$/, '') + '/aigc' + path
  await applyDpopProof({ method: init.method ?? 'GET', url, headers })
  const response = await fetch(url, { ...init, headers, credentials: 'include' }).catch((error) => {
    if (init.signal?.aborted) throw error
    throw new Error('连接学习助手失败，请稍后重试。', { cause: error })
  })
  if (response.status === 401 && retry && (await tryRefreshToken()))
    return aiFetch(path, init, false)
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as { msg?: string }
    throw new AiRequestError(error.msg ?? '学习助手暂不可用，请稍后重试。', response.status)
  }
  return response
}
export async function aiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await aiFetch(path, init)
  const envelope = (await response.json()) as { code: number; msg?: string; data: T }
  if (envelope.code !== 200) throw new AiRequestError(envelope.msg ?? '请求失败', envelope.code)
  return envelope.data
}
export function parseEvents(buffer: string): { events: AiEvent[]; rest: string } {
  const frames = buffer.replace(/\r\n/g, '\n').split('\n\n')
  const rest = frames.pop() ?? ''
  const events = frames.flatMap((frame) => {
    const data = frame
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n')
    return data ? [JSON.parse(data) as AiEvent] : []
  })
  return { events, rest }
}
export async function streamChat(
  sessionId: string,
  question: string,
  signal: AbortSignal,
  onEvent: (event: AiEvent) => void,
  regenerateMessageId?: string,
): Promise<void> {
  const response = await aiFetch('/chat', {
    method: 'POST',
    body: JSON.stringify({ sessionId, question, regenerateMessageId }),
    signal,
  })
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const error = (await response.json().catch(() => ({}))) as { msg?: string }
    throw new Error(error.msg ?? '无法开始对话')
  }
  if (!response.body) throw new Error('浏览器不支持流式响应')
  const reader = response.body.getReader(),
    decoder = new TextDecoder()
  let buffer = '',
    stopped = false
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const parsed = parseEvents(buffer)
      buffer = parsed.rest
      for (const event of parsed.events) {
        if (event.eventType === 'error') throw new Error(String(event.eventData))
        if (event.eventType === 'stop') stopped = true
        onEvent(event)
      }
      if (done) break
    }
    if (!stopped) throw new Error('连接已中断，回复可能不完整')
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
