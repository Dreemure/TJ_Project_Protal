import { describe, expect, it, vi } from 'vite-plus/test'
vi.mock('@/utils/sign', () => ({ applyDpopProof: vi.fn<() => Promise<void>>() }))
vi.mock('@/utils/refreshToken', () => ({ tryRefreshToken: vi.fn<() => Promise<boolean>>() }))
import { parseEvents } from '@/api/aigc'
describe('AI 事件流', () => {
  it('保留跨网络分片的事件，并处理 CRLF 与结束事件', () => {
    const first = parseEvents(
      'data: {"eventType":"data","eventData":"你好"}\r\n\r\ndata: {"eventType":"st',
    )
    expect(first.events[0]?.eventData).toBe('你好')
    const second = parseEvents(first.rest + 'op","eventData":""}\n\n')
    expect(second.events[0]?.eventType).toBe('stop')
    expect(second.rest).toBe('')
  })
  it('忽略心跳和空帧', () => {
    expect(parseEvents(': ping\n\n').events).toEqual([])
  })
})
