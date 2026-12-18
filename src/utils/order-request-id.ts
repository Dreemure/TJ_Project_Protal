/**
 * 下单请求号（幂等键）。
 *
 * 为什么需要：`placeOrder` 不是天然幂等的——用户点「去结算」时可能遇到超时/网络抖动，
 * 重试若带新的请求号就会生成第二张订单。这里给「同一批课程的一次结算」固定一个 requestId，
 * 重试时原样带上，后端凭 `order.request_id` 唯一索引回放原单。
 *
 * 键怎么定：按「排序后的课程 id」区分——同一批课程重试是同一单；换了一门课就是另一次下单，
 * 要新的请求号。存 sessionStorage：同一标签页刷新仍在，关掉标签页即失效。
 * 后端另有预下单 orderId 主键兜底（旧客户端不传 requestId 也能命中）。
 */
const PREFIX = 'tj:order-request:'

const storageKey = (courseIds: Array<string | number>): string =>
  PREFIX + [...courseIds].map(String).sort().join(',')

/** 取本次结算的请求号；没有就生成一个存起来（同一标签页内重试拿到同一个值） */
export const getOrderRequestId = (courseIds: Array<string | number>): string => {
  const key = storageKey(courseIds)
  try {
    const existed = sessionStorage.getItem(key)
    if (existed) return existed
    const created = createRequestId()
    sessionStorage.setItem(key, created)
    return created
  } catch {
    // 隐私模式 / 存储被禁用：给一次性请求号，后端仍按 orderId 幂等兜底
    return createRequestId()
  }
}

/** 下单成功后清掉：下一次结算重新生成（失败/超时不调用，保证重试沿用同一个号） */
export const clearOrderRequestId = (courseIds: Array<string | number>): void => {
  try {
    sessionStorage.removeItem(storageKey(courseIds))
  } catch {
    // ignore
  }
}

const createRequestId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // 非安全上下文（http 内网 IP）没有 randomUUID：退回 getRandomValues 手拼 UUID v4
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10).join('')}`
}
