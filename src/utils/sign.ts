/**
 * DPoP 风格的请求签名（协议见 TJ_Project_Api/docs/request-signing.md）。
 *
 * <h3>这个文件解决什么</h3>
 * 浏览器无法使用客户端证书（平台限制），所以"请求确实来自某个已登记的客户端"这件事
 * 只能靠应用层签名。每把密钥绑定一个浏览器实例：首次使用时本地生成 ECDSA P-256 密钥对，
 * 私钥留在设备上，公钥登记到服务端（`POST /auth/v2/sign-keys`）。
 * 之后每个请求带上签名头，网关用登记的公钥验签。
 *
 * <h3>算法与编码（必须与 Java 侧逐字节一致）</h3>
 * - ECDSA **P-256 + SHA-256（ES256）**
 * - 签名 **P1363（raw r‖s，64 字节）**：Web Crypto 的 `subtle.sign` 原生就是这个格式，
 *   所以浏览器侧不需要 DER 转换（Java 侧要转，因为 `SHA256withECDSA` 只吃 DER）
 * - Base64url **无 padding**
 * - 公钥 **SPKI(DER) 的 Base64url**
 *
 * <h3>规范字符串（DPoP 风格：不签请求体）</h3>
 * ```
 * METHOD \n PATH \n QUERY \n TIMESTAMP \n NONCE
 * ```
 * 不签 body 是刻意的：RFC 9449 明确"报文完整性由 TLS 层负责"，这样两端都不必处理
 * 请求体规范化（那是签名方案里最容易出分歧的地方）。
 *
 * <h3>⚠️ 安全边界（不要夸大它的作用）</h3>
 * 私钥存在 `localStorage` 里，**XSS 可以读走它**。RFC 9449 对此的立场是明确的：
 * 浏览器端的持有证明在应用层没有可行防御，属于 out of scope。
 * 它能额外挡住的是"token 被单独泄露（日志、代理、截图）但私钥没泄露"这一种场景 ——
 * 有真实价值，但不是万能的。
 *
 * <h3>⚠️ 与 Admin 的同名文件必须保持一致</h3>
 * 两个项目各自维护一份（没有 monorepo 共享机制）。**改这里要同步改另一边**，
 * 否则两端行为会漂移，而漂移不会报错、只表现为"某一端偶发验签失败"。
 */
import { TOKEN_NAME } from '../config/global'
import { getApiHost } from '../config/proxy'

/**
 * 后端地址。
 *
 * ⚠️ 与 `request.ts` 用**同一个来源**（`getApiHost()`），不要各写一份 ——
 * 两处漂移的表现是"业务请求正常、唯独登记公钥打到别处"，很难往这上面想。
 */
const HOST = getApiHost()

// ==================== 常量 ====================

/** 密钥材料与状态的存储键 */
const KEY_ID_KEY = 'tj:sign:keyId'
const PRIVATE_KEY_KEY = 'tj:sign:privateKey'
const PUBLIC_KEY_KEY = 'tj:sign:publicKey'
const REGISTERED_KEY = 'tj:sign:registered'

/** 与服务端一致的请求头名 */
const HEADER_KEY_ID = 'X-Tj-Key-Id'
const HEADER_TIMESTAMP = 'X-Tj-Timestamp'
const HEADER_NONCE = 'X-Tj-Nonce'
const HEADER_SIGNATURE = 'X-Tj-Signature'

/** 密钥登记接口（走网关，故带 /auth 前缀；StripPrefix=1 后到 auth 是 /v2/sign-keys） */
/**
 * 公钥登记接口。
 *
 * ⚠️ 必须拼上 API host，**不能**用相对路径 —— 相对路径会打到**页面自己的源**
 * （dev 下就是 Vite 服务器 :5173），而不是后端。后果有两层：
 *   1. 登记恒失败（404），公钥永远登记不上 → 开关一开就是全量 401；
 *   2. `tj:sign:registered` 永不置位，于是**每个业务请求都会附带一次失败的登记请求**，
 *      请求数翻倍、控制台持续刷警告。
 * 实测过：dev 下捕获到的是 `POST http://localhost:5173/auth/v2/sign-keys`。
 */
const signKeyEndpoint = (): string => `${HOST}/auth/v2/sign-keys`

// ==================== 编码辅助 ====================

/** ArrayBuffer → Base64url（无 padding） */
function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (const b of bytes) {
    binary += String.fromCharCode(b)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Base64url → ArrayBuffer。
 *
 * 返回 ArrayBuffer 而不是 Uint8Array：TS 的 DOM 类型里 `crypto.subtle.importKey`
 * 收的是 `BufferSource`，而 `Uint8Array<ArrayBufferLike>` 与之不兼容
 * （TS2769，实测报错）。直接给底层的 ArrayBuffer 最省事，也不需要断言。
 */
function fromBase64Url(value: string): ArrayBuffer {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(normalized)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

/** 随机字节 → 十六进制（nonce 用） */
function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * 当前环境能否做签名。
 *
 * <p>`crypto.subtle` 只在**安全上下文**（HTTPS 或 localhost）可用 ——
 * 用 `http://192.168.x.x` 访问后台时它是 `undefined`。这时必须优雅降级，
 * 不能因为签名不可用就让整个后台打不开。</p>
 */
function canSign(): boolean {
  try {
    return (
      typeof crypto !== 'undefined' &&
      typeof crypto.subtle !== 'undefined' &&
      typeof crypto.subtle.generateKey === 'function'
    )
  } catch {
    return false
  }
}

// ==================== 密钥的生成与读取 ====================

interface SignKey {
  keyId: string
  privateKey: CryptoKey
  publicKey: string
}

/** 从 localStorage 读已存在的密钥；不存在则生成并落盘 */
async function loadOrCreateKey(): Promise<SignKey | null> {
  if (!canSign()) {
    return null
  }
  try {
    const keyId = localStorage.getItem(KEY_ID_KEY)
    const pkcs8 = localStorage.getItem(PRIVATE_KEY_KEY)
    const spki = localStorage.getItem(PUBLIC_KEY_KEY)

    if (keyId && pkcs8 && spki) {
      const privateKey = await crypto.subtle.importKey(
        'pkcs8',
        fromBase64Url(pkcs8),
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign'],
      )
      return { keyId, privateKey, publicKey: spki }
    }

    // 首次使用：生成并保存。
    // extractable 必须为 true —— 否则导不出私钥，刷新页面就换一把新密钥
    // （表现为"每次刷新都变成一个新客户端"，服务端的密钥表会被撑满）。
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
      'sign',
      'verify',
    ])
    const newKeyId = `k_${randomHex(12)}`
    const privateKeySpki = toBase64Url(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
    const publicKeySpki = toBase64Url(await crypto.subtle.exportKey('spki', pair.publicKey))

    localStorage.setItem(KEY_ID_KEY, newKeyId)
    localStorage.setItem(PRIVATE_KEY_KEY, privateKeySpki)
    localStorage.setItem(PUBLIC_KEY_KEY, publicKeySpki)
    // 换了新密钥，之前的登记状态作废
    localStorage.removeItem(REGISTERED_KEY)

    return { keyId: newKeyId, privateKey: pair.privateKey, publicKey: publicKeySpki }
  } catch (e) {
    // 隐私模式 / 存储配额 / 非安全上下文：降级为"不签名"，不阻断业务流程
    console.warn('[sign] 初始化签名密钥失败，本次将不带签名：', e)
    return null
  }
}

// ==================== 公钥登记 ====================

/** 同一时刻只允许一个登记请求在飞（并发请求会同时触发登记） */
let registering: Promise<void> | null = null

/**
 * 确保公钥已登记到服务端。
 *
 * <p>只做一次；失败不抛出去 —— 登记失败不该打断用户正在做的事（下次请求会再试）。</p>
 */
export function ensureSignKeyRegistered(): Promise<void> {
  if (!canSign() || localStorage.getItem(REGISTERED_KEY) === '1') {
    return Promise.resolve()
  }
  if (registering) {
    return registering
  }
  /**
   * ⚠️ `registering` 的清理必须挂在**返回出来的 Promise** 上，不能写在下面这个
   * async 函数体内的 `finally` 里 —— 这是个很隐蔽的时序坑：
   *
   * async 函数会**同步**执行到第一个 `await`。而"还没有 token / 还没有 keyId"这条
   * 提前 return 的分支在 return 之前**一个 await 都没有**，于是整个函数体（含 finally）
   * 同步跑完，`finally` 里的 `registering = null` 在**赋值之前**就执行了（那时它本来就是 null）。
   * 紧接着 `registering = <这面已 resolve 的 Promise>` —— 它就此**永久驻留**，
   * 之后每次调用都在上面的 `if (registering)` 处早退，**登记永远不会真正执行**。
   *
   * 后果：全新浏览器首次访问（必定没有 token）就把这条路堵死，
   * 登录之后整个页面会话都不会再尝试登记 —— 公钥从未登记，网关查不到公钥，
   * 开关一开就是全量 401。实测过：首访后连打 8 个业务请求，sign-keys 请求 0 次。
   */
  const task = (async () => {
    try {
      const keyId = localStorage.getItem(KEY_ID_KEY)
      const publicKey = localStorage.getItem(PUBLIC_KEY_KEY)
      const token = sessionStorage.getItem(TOKEN_NAME)
      // 未登录时不登记：该接口需要登录态（要绑定到具体用户）
      if (!keyId || !publicKey || !token) {
        return
      }
      const res = await fetch(signKeyEndpoint(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', authorization: token },
        body: JSON.stringify({ keyId, publicKey, algorithm: 'ES256' }),
      })
      if (res.ok) {
        localStorage.setItem(REGISTERED_KEY, '1')
      } else {
        console.warn('[sign] 公钥登记未成功，HTTP', res.status)
      }
    } catch (e) {
      console.warn('[sign] 公钥登记异常（不影响业务请求）：', e)
    } finally {
      // 注意：这里**不要**清 registering（原因见上）
    }
  })()
  registering = task.finally(() => {
    registering = null
  })
  return registering
}

// ==================== 规范字符串 ====================

/**
 * 查询串规范化：按 key 字典序升序，同名 key 按 value 升序，`key=value` 用 `&` 连接。
 *
 * <p>**必须与服务端算法一致**。不排序的话 `?a=1&b=2` 与 `?b=2&a=1` 会算出不同签名，
 * 表现为"偶发验签失败"，极难排查。</p>
 *
 * <p>⚠️ 这个函数同时被用作 axios 的 `paramsSerializer`，
 * 所以"实际发出的查询串"与"参与签名的查询串"天然是同一份 —— 这是刻意的设计。</p>
 */
export function canonicalQuery(params: Record<string, unknown> | undefined): string {
  if (!params) {
    return ''
  }
  const pairs: string[] = []
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue // 与 axios 默认行为一致：null/undefined 不出现在查询串里
    }
    for (const item of Array.isArray(value) ? value : [value]) {
      const encoded = encodeScalar(item)
      if (encoded === null) {
        // 非标量（对象/函数等）：不能用 String() 硬转（会得到 "[object Object]"，
        // 既没意义又会让服务端拿到垃圾值），直接跳过。
        // 本项目不存在对象型查询参数；真出现了应当在调用处修，而不是在这里硬转。
        console.warn('[sign] 查询参数含非标量值，已跳过：', key)
        continue
      }
      pairs.push(`${key}=${encoded}`)
    }
  }
  pairs.sort()
  return pairs.join('&')
}

/** 标量 → URL 编码；非标量返回 null（调用方跳过） */
function encodeScalar(value: unknown): string | null {
  switch (typeof value) {
    case 'string':
      return encodeURIComponent(value)
    case 'number':
    case 'boolean':
    case 'bigint':
      return encodeURIComponent(String(value))
    default:
      return null
  }
}

/** 按协议拼出待签名的规范字符串 */
export function buildCanonicalString(
  method: string,
  path: string,
  query: string,
  timestamp: string,
  nonce: string,
): string {
  return [method.toUpperCase(), path, query, timestamp, nonce].join('\n')
}

// ==================== 给请求加签名头 ====================

interface SignableConfig {
  method?: string
  url?: string
  baseURL?: string
  params?: Record<string, unknown>
  headers: { set: (k: string, v: string) => void }
}

/**
 * 给 axios 请求配置加签名头。
 *
 * <p>**任何失败都不抛异常**：签名不可用（非安全上下文、隐私模式、密钥损坏）时
 * 应降级为"不带签名发出"，而不是让整个后台打不开。
 * 服务端若要强制签名，它会拒绝 —— 那才是正确的失败位置。</p>
 */
export async function applySignature(config: SignableConfig): Promise<void> {
  try {
    if (!canSign()) {
      return
    }
    // 首次使用时登记公钥（已登记则是空操作）
    await ensureSignKeyRegistered()

    const key = await loadOrCreateKey()
    if (!key) {
      return
    }

    // 解析出"网关看到的"路径与查询串
    const base = config.baseURL ?? ''
    const url = config.url ?? ''
    const target = url.startsWith('http')
      ? url
      : `${base.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`
    // 用占位 origin 解析相对路径；只取 pathname/search，origin 不参与签名
    const parsed = new URL(target, 'http://placeholder.local')
    const path = parsed.pathname
    // 以"即将发出的那一份"为准：URL 里已带的查询串优先，否则用 params 的规范化结果
    const query = parsed.search ? parsed.search.slice(1) : canonicalQuery(config.params)

    const timestamp = String(Math.floor(Date.now() / 1000))
    const nonce = randomHex(16)
    const canonical = buildCanonicalString(config.method ?? 'GET', path, query, timestamp, nonce)

    const signature = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      key.privateKey,
      new TextEncoder().encode(canonical),
    )

    config.headers.set(HEADER_KEY_ID, key.keyId)
    config.headers.set(HEADER_TIMESTAMP, timestamp)
    config.headers.set(HEADER_NONCE, nonce)
    config.headers.set(HEADER_SIGNATURE, toBase64Url(signature))
  } catch (e) {
    console.warn('[sign] 生成请求签名失败，本次请求不带签名：', e)
  }
}

/** axios 用的 paramsSerializer（保证"发出去的"与"参与签名的"是同一份序列化结果） */
export const paramsSerializer = {
  serialize: (params: Record<string, unknown>) => canonicalQuery(params),
}
