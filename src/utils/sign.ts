/**
 * DPoP（Demonstrating Proof of Possession）请求证明。
 *
 * 每个请求都携带一个 `DPoP` 头，值是 ES256 签名的 JWT：
 *   header  = { typ: 'dpop+jwt', alg: 'ES256', jwk: { kty, crv, x, y } }
 *   payload = { htm, htu, iat, jti, ath? }
 * 服务端通过内嵌的公钥校验请求确实由当前浏览器发起，并把 access token 绑定到该密钥。
 *
 * 密钥首次使用时在浏览器内生成：私钥以 PKCS#8 的 Base64url 形式存 localStorage，
 * 公钥以 JWK JSON 形式存 localStorage，不再向后端注册签名公钥。
 *
 * 非安全上下文（http://IP，没有 crypto.subtle）下自动降级：只打印警告，
 * 请求照常发出（不带 DPoP 头），不能因为签名不可用导致页面打不开。
 *
 * 注意：本文件与另一个前端项目中的同名文件保持完全一致，修改时请同步两边。
 */
import { TOKEN_NAME } from '../config/global'

/** 私钥（PKCS#8）在 localStorage 中的键，沿用旧签名方案的存储键。 */
const PRIVATE_KEY_STORAGE_KEY = 'tj:sign:privateKey'
/** 公钥（JWK JSON）在 localStorage 中的键，沿用旧签名方案的存储键。 */
const PUBLIC_KEY_STORAGE_KEY = 'tj:sign:publicKey'

/** 登录/刷新接口只校验 DPoP 证明本身，不与 access token 绑定（不带 ath）。 */
const TOKEN_ENDPOINTS = [
  '/auth/v2/accounts/login',
  '/auth/v2/accounts/admin/login',
  '/auth/v2/accounts/refresh',
  '/auth/v2/accounts/admin/refresh',
]

interface DpopJwk {
  kty: 'EC'
  crv: 'P-256'
  x: string
  y: string
}

interface DpopHeader {
  typ: 'dpop+jwt'
  alg: 'ES256'
  jwk: DpopJwk
}

interface DpopPayload {
  htm: string
  htu: string
  iat: number
  jti: string
  ath?: string
}

interface SigningKey {
  privateKey: CryptoKey
  publicJwk: DpopJwk
}

/** applyDpopProof 只依赖 axios / fetch 请求配置中这几个字段。 */
export interface DpopRequestConfig {
  method?: string
  url?: string
  baseURL?: string
  headers?: {
    set?: (name: string, value: string) => unknown
  }
}

const encoder = new TextEncoder()

let signingKeyPromise: Promise<SigningKey> | null = null
let warnedUnsupported = false

function getSubtle(): SubtleCrypto | null {
  if (typeof crypto === 'undefined') {
    return null
  }
  return crypto.subtle ?? null
}

/** 当前环境是否具备 Web Crypto（HTTPS / localhost 下为 true）。 */
export function canSign(): boolean {
  return getSubtle() !== null
}

/** 把二进制数据编码为无 padding 的 Base64url。 */
export function base64UrlEncode(data: ArrayBuffer | Uint8Array<ArrayBufferLike>): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** 解码无 padding 的 Base64url，返回独立 ArrayBuffer 上的字节数组。 */
export function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

/** 生成指定字节数的随机十六进制串，用于 jti。 */
export function randomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  let hex = ''
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0')
  }
  return hex
}

function isP256Coordinate(value: unknown): value is string {
  return typeof value === 'string' && /^[\w-]{43}$/.test(value)
}

function toPublicJwk(exported: JsonWebKey): DpopJwk {
  const { kty, crv, x, y } = exported
  if (kty !== 'EC' || crv !== 'P-256' || !isP256Coordinate(x) || !isP256Coordinate(y)) {
    throw new Error('导出的 DPoP 公钥格式不正确')
  }
  return { kty: 'EC', crv: 'P-256', x, y }
}

function parsePublicJwk(raw: string): DpopJwk {
  const parsed: unknown = JSON.parse(raw)
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('DPoP 公钥格式不正确')
  }
  const record = parsed as Record<string, unknown>
  const x = record['x']
  const y = record['y']
  if (
    record['kty'] !== 'EC' ||
    record['crv'] !== 'P-256' ||
    !isP256Coordinate(x) ||
    !isP256Coordinate(y)
  ) {
    throw new Error('DPoP 公钥格式不正确')
  }
  return { kty: 'EC', crv: 'P-256', x, y }
}

function readLocalStorage(key: string): string | null {
  try {
    return globalThis.localStorage.getItem(key) || null
  } catch {
    return null
  }
}

function writeLocalStorage(key: string, value: string): void {
  try {
    globalThis.localStorage.setItem(key, value)
  } catch (error) {
    console.warn('[DPoP] 无法持久化 DPoP 密钥，本页内仍可继续使用', error)
  }
}

async function generateSigningKey(subtle: SubtleCrypto): Promise<SigningKey> {
  const keyPair = (await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair
  const publicJwk = toPublicJwk(await subtle.exportKey('jwk', keyPair.publicKey))
  const pkcs8 = await subtle.exportKey('pkcs8', keyPair.privateKey)
  writeLocalStorage(PRIVATE_KEY_STORAGE_KEY, base64UrlEncode(pkcs8))
  writeLocalStorage(PUBLIC_KEY_STORAGE_KEY, JSON.stringify(publicJwk))
  return { privateKey: keyPair.privateKey, publicJwk }
}

async function loadOrCreateSigningKey(): Promise<SigningKey> {
  const subtle = getSubtle()
  if (!subtle) {
    throw new Error('当前环境不支持 Web Crypto')
  }
  const storedPrivateKey = readLocalStorage(PRIVATE_KEY_STORAGE_KEY)
  const storedPublicJwk = readLocalStorage(PUBLIC_KEY_STORAGE_KEY)
  if (storedPrivateKey && storedPublicJwk) {
    try {
      const privateKey = await subtle.importKey(
        'pkcs8',
        base64UrlDecode(storedPrivateKey),
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign'],
      )
      return { privateKey, publicJwk: parsePublicJwk(storedPublicJwk) }
    } catch (error) {
      console.warn('[DPoP] 本地保存的 DPoP 密钥不可用，将重新生成', error)
    }
  }
  return generateSigningKey(subtle)
}

function getSigningKey(): Promise<SigningKey> {
  if (signingKeyPromise) {
    return signingKeyPromise
  }
  const pending = loadOrCreateSigningKey().catch((error: unknown) => {
    console.warn('[DPoP] 初始化 DPoP 密钥失败，稍后请求会重试', error)
    signingKeyPromise = null
    throw error
  })
  signingKeyPromise = pending
  return pending
}

async function sha256Base64Url(value: string): Promise<string> {
  const subtle = getSubtle()
  if (!subtle) {
    throw new Error('当前环境不支持 Web Crypto')
  }
  const digest = await subtle.digest('SHA-256', encoder.encode(value))
  return base64UrlEncode(digest)
}

function readAccessToken(): string | null {
  try {
    return globalThis.sessionStorage.getItem(TOKEN_NAME) || null
  } catch {
    return null
  }
}

function warnUnsupported(): void {
  if (warnedUnsupported) {
    return
  }
  warnedUnsupported = true
  console.warn('[DPoP] 当前环境不支持 Web Crypto（需要 HTTPS 或 localhost），已跳过 DPoP 请求签名')
}

function isTokenEndpoint(path: string): boolean {
  const normalized = path.length > 1 ? path.replace(/\/+$/, '') : path
  return TOKEN_ENDPOINTS.some(
    (endpoint) => normalized === endpoint || normalized.endsWith(endpoint),
  )
}

/**
 * 解析出网关看到的请求路径：忽略 query 与 hash，只保留 pathname。
 * baseURL + url 按 axios 的拼接方式合并，用占位 origin 解析成绝对 URL。
 */
function resolveRequestPath(config: DpopRequestConfig): string {
  const url = config.url ?? ''
  const baseURL = config.baseURL ?? ''
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(url)
  let target = url
  if (baseURL && !hasScheme) {
    target = `${baseURL.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`
  }
  return new URL(target, 'http://dpop.invalid').pathname
}

/**
 * 构造一个 DPoP proof（JWT 字符串）。
 * @param method HTTP 方法，写入 htm 时会转成大写
 * @param path   网关看到的请求路径（不含 query），写入 htu
 * @param accessToken 有值时写入 ath；登录/刷新等接口不传
 */
export async function buildProof(
  method: string,
  path: string,
  accessToken?: string | null,
): Promise<string> {
  const subtle = getSubtle()
  if (!subtle) {
    throw new Error('当前环境不支持 Web Crypto')
  }
  const signingKey = await getSigningKey()
  const header: DpopHeader = {
    typ: 'dpop+jwt',
    alg: 'ES256',
    jwk: {
      kty: 'EC',
      crv: 'P-256',
      x: signingKey.publicJwk.x,
      y: signingKey.publicJwk.y,
    },
  }
  const payload: DpopPayload = {
    htm: method.toUpperCase(),
    htu: path.startsWith('/') ? path : `/${path}`,
    iat: Math.floor(Date.now() / 1000),
    jti: randomHex(16),
  }
  if (accessToken) {
    payload.ath = await sha256Base64Url(accessToken)
  }
  const encodedHeader = base64UrlEncode(encoder.encode(JSON.stringify(header)))
  const encodedPayload = base64UrlEncode(encoder.encode(JSON.stringify(payload)))
  const signingInput = `${encodedHeader}.${encodedPayload}`
  // Web Crypto 的 ECDSA 签名结果本身就是 IEEE P1363（raw r‖s），直接编码即可。
  const signature = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey.privateKey,
    encoder.encode(signingInput),
  )
  return `${signingInput}.${base64UrlEncode(signature)}`
}

/**
 * 给 axios 请求配置挂上 `DPoP` 头。
 * 任何失败（无 Web Crypto、密钥不可用、请求头不可写等）都只 warn 后返回，
 * 让请求降级为不带 DPoP 头发送，绝不阻断业务流程。
 */
export async function applyDpopProof(config: DpopRequestConfig): Promise<void> {
  if (!canSign()) {
    warnUnsupported()
    return
  }
  try {
    const path = resolveRequestPath(config)
    const accessToken = isTokenEndpoint(path) ? null : readAccessToken()
    const proof = await buildProof(config.method ?? 'GET', path, accessToken)
    const headers = config.headers
    if (!headers || typeof headers.set !== 'function') {
      throw new Error('请求头不可写，无法附加 DPoP')
    }
    headers.set('DPoP', proof)
  } catch (error) {
    console.warn('[DPoP] 生成请求证明失败，本次请求将不带 DPoP 头发送', error)
  }
}
