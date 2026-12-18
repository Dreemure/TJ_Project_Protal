import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { clearOrderRequestId, getOrderRequestId } from '@/utils/order-request-id'

describe('order-request-id（下单幂等键）', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('同一批课程不论顺序都拿到同一个请求号', () => {
    const first = getOrderRequestId([3, 1])
    expect(getOrderRequestId([1, 3])).toBe(first)
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  })

  it('不同课程批次互不影响', () => {
    expect(getOrderRequestId([1])).not.toBe(getOrderRequestId([2]))
  })

  it('成功后清掉，下一次结算是新的请求号', () => {
    const first = getOrderRequestId(['7'])
    clearOrderRequestId(['7'])
    expect(getOrderRequestId([7])).not.toBe(first)
  })
})
