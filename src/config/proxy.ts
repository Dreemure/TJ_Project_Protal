/**
 * 各环境的接口地址（站点根地址与 CDN）。
 *
 * <h3>⚠️ 键名必须覆盖 `import.meta.env.MODE` 的全部取值</h3>
 *
 * <p>Vite 的 <b>默认构建模式就是 `production`</b>（没有 `.env.production` 时，
 * `import.meta.env.MODE === 'production'`）。而这份表里原先只有 `product` ——
 * 于是生产构建下 `proxy['production']` 是 <b>undefined</b>，</p>
 *
 * <pre>
 * const host = proxy[env].host   // → TypeError: Cannot read properties of undefined (reading 'host')
 * </pre>
 *
 * <p>这个异常发生在<b>模块求值阶段</b>（`src/utils/request.ts` 的顶层），
 * 也就是在 `main.ts` 挂载应用<b>之前</b>就抛出来了。表现是：</p>
 * <ul>
 *   <li>页面完全空白，`#app` 里什么都没有；</li>
 *   <li>控制台只有一行 `Cannot read properties of undefined (reading 'host')`，没有堆栈指向业务代码；</li>
 *   <li>`usePageSeo` 从未执行，`&lt;title&gt;` 停在 `index.html` 的静态兜底 —— 于是 e2e 里
 *       「404 页标题含『页面不存在』」这条断言也一起失败，看起来像"路由坏了"。</li>
 * </ul>
 *
 * <p>换句话说：<b>开发服务器一切正常，只有 `build` + `preview` 会白屏。</b>
 * 修好键名之后，这个坑的复现方式是：</p>
 *
 * <pre>
 * pnpm build-only &amp;&amp; pnpm preview   # 打开 http://localhost:4173
 * </pre>
 *
 * <p>因此新增/重命名环境键时，务必同时确认 `MODE` 的取值集合。
 * 为防再次踩坑，取值统一通过 {@link getProxyEnv} 收口：它找不到对应键时
 * <b>回退到 `development` 并打警告</b>，而不是让整个应用在导入阶段崩掉。</p>
 */

/** 环境配置的形状：每个环境都要有 host，cdn 可选 */
export interface ProxyEnvConfig {
  /** 接口网关地址（不含结尾斜杠） */
  host: string
  /** 该环境的 CDN 前缀，没有就留空 */
  cdn?: string
}

/**
 * 真实环境的键。
 *
 * 显式写出来（而不是 `keyof typeof proxy`）是为了让 `proxy` 的索引访问有确定的类型：
 * 用 `keyof typeof proxy` 会形成循环，索引结果会退化成 `ProxyEnvConfig | undefined`。
 * 新增环境时**两边都要加**。
 */
export type ProxyEnv = 'local' | 'development' | 'test' | 'product' | 'production'

/**
 * `MODE` 可能取到的全部值 = 真实环境 + `mock`。
 *
 * 单独区分是因为 `mock` 不是"一个环境的接口地址"，而是一种<b>把请求指向 mock 服务</b>的模式，
 * 它不该出现在站点地址表里。`getProxyEnv()` 返回这个更宽的类型，调用方才能安全地判 `'mock'`。
 */
export type ProxyMode = ProxyEnv | 'mock'

const proxy: Record<ProxyEnv, ProxyEnvConfig> = {
  /** 本地后端：网关端口 10010，路由是 `/<服务名>/**` + StripPrefix=1，所以不要在 host 上再拼 /api */
  local: {
    host: 'http://localhost:10010',
  },
  development: {
    host: 'http://api.tianji.com',
    cdn: '',
  },
  test: {
    host: 'https://tjxt-user-t.itheima.net/api',
    cdn: '',
  },
  /**
   * 生产环境。
   *
   * ⚠️ `product` 是**历史键名**，保留它是因为文档与老配置里都写的是这个名字；
   * `production` 才是 Vite 默认构建模式下 `MODE` 的真实取值 —— 两个都要有。
   */
  product: {
    host: 'https://tjxt-user-t.itheima.net/api',
    cdn: '',
  },
  production: {
    host: 'https://tjxt-user-t.itheima.net/api',
    cdn: '',
  },
}

/** 兜底环境：任何未知 MODE 都落到它 */
const FALLBACK_ENV: ProxyEnv = 'development'

/** mock 环境：把请求指向 mock 服务（不是真实环境，所以不在上面的表里） */
export const MOCK_HOST = 'https://mock.boxuegu.com/mock/3359'

/**
 * 把 `import.meta.env.MODE` 解析成可用的取值。
 *
 * @param mode 通常是 `import.meta.env.MODE`；不传则读它
 * @returns 表里存在的真实环境名，或 `'mock'`；未知取值回退到 {@link FALLBACK_ENV}
 */
export const getProxyEnv = (mode?: string): ProxyMode => {
  const raw = mode ?? import.meta.env.MODE ?? FALLBACK_ENV
  if (raw === 'mock') {
    return 'mock'
  }
  if (raw in proxy) {
    return raw as ProxyEnv
  }
  // 只在真的配错时才出声：这里不能用 throw（那正是我们要避免的白屏）
  console.warn(
    `[config/proxy] 未知的环境 "${raw}"，已回退到 "${FALLBACK_ENV}"。` +
      `请在 src/config/proxy.ts 里补上该键（可用键：${Object.keys(proxy).join(' / ')} / mock）。`,
  )
  return FALLBACK_ENV
}

/**
 * 取某个环境的配置。
 *
 * @param mode 通常是 `import.meta.env.MODE`；不传则读它
 */
export const getProxyConfig = (mode?: string): ProxyEnvConfig => {
  const env = getProxyEnv(mode)
  return env === 'mock' ? { host: MOCK_HOST } : proxy[env]
}

/**
 * 取当前环境的接口根地址（`mock` 模式返回 mock 服务地址）。
 *
 * 业务代码优先用它，而不是自己去索引 `proxy[...]` —— 索引写法一旦键名对不上就是
 * 上面那种"整个应用挂掉"的后果，而这里永远不会返回 undefined。
 *
 * <h3>构建期覆盖（`VITE_API_HOST`）</h3>
 *
 * <p>上面那张表是按 `MODE` 索引的，生产地址写死在源码里。容器化部署
 * （见 `Dockerfile` 与 `TJ_Project_Api/docker/docker-compose.yaml`）需要把接口指向
 * compose 里的网关，而那个地址因环境而异 —— 给一个环境变量出口，比为部署改源码安全得多。</p>
 *
 * <p><b>未设置时行为与改动前完全一致</b>：`VITE_API_HOST` 未定义时直接落到原来那一行。
 * 所以本地开发、现有 CI、原有部署都不受影响。</p>
 */
export const getApiHost = (mode?: string): string => {
  const override = import.meta.env.VITE_API_HOST
  if (typeof override === 'string' && override.length > 0) {
    // 去掉结尾斜杠：调用方会自己拼 `/course/v2/...`，多一个斜杠就是双斜杠路径
    return override.replace(/\/+$/, '')
  }
  return getProxyConfig(mode).host
}

export default proxy
