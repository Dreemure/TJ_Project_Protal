/**
 * 搜索历史（复合搜索下拉的「搜索过的东西存下来」）。
 *
 * <h3>为什么单独抽成 composable</h3>
 *
 * <p>「记录 / 去重 / 限长 / 上限 / 单条删 / 清空 / 降级」这七件事里有五件是<b>数据规则</b>，
 * 与面板怎么渲染无关。放在 {@link HeaderSearch} 里会让那个组件既管交互又管数据清洗，
 * 而这类规则恰恰是最容易被"顺手改坏"的部分（改个 UI 不小心动了持久化逻辑）。
 * 抽出来之后：组件只调用 {@link SearchHistoryController} 暴露的四个动作。</p>
 *
 * <h3>为什么是 localStorage + `useLocalStorageState`，而不是 pinia</h3>
 *
 * <p>项目里持久化有两条既有路线，按"数据属于谁"分工：</p>
 * <ul>
 *   <li><b>跨页面共享的业务状态</b> → pinia + `pinia-plugin-persistedstate`
 *       （`stores/language.ts`、`stores/dataCache.ts`）；</li>
 *   <li><b>单个组件自己的 UI 状态</b> → `vue-hooks-plus` 的 `useLocalStorageState`
 *       （本组件原来就是这么写的，`vue-hooks-plus` 也已是既有依赖）。</li>
 * </ul>
 * <p>搜索历史只被头部搜索框读写，没有任何其它模块需要订阅它，属于后者。
 * 走 pinia 要新建 store 文件、并把"只在头部用的东西"提升成全局状态，
 * 反而更难说清它的归属。</p>
 *
 * <h3>关于"降级"这件事（本地存储一定不可信）</h3>
 *
 * <p>localStorage 有<b>三种</b>失败方式，任何一种都不能让搜索框崩掉，这里逐条兜住：</p>
 * <ol>
 *   <li><b>读到非法 JSON</b>（用户手改过 / 旧版本格式）——
 *       {@link safeParse} 里 try/catch，解析失败当成"没有历史"；</li>
 *   <li><b>读到合法 JSON 但不是字符串数组</b>（`{"a":1}`、`"abc"`、`[1,null,{}]`）——
 *       这一类最阴险：`JSON.parse` 根本不报错，直到模板里 `.map()` 才抛，
 *       而且抛在 computed 里会把整个面板渲染带崩。
 *       所以每次读出来都过一遍 {@link normalizeList} 做<b>形状校验</b>，不是只看 `null`；</li>
 *   <li><b>存储本身不可用</b>（隐私模式、被策略禁用、配额写满）——
 *       `useLocalStorageState` 内部对 `getStorage()` 与 `setItem` 都包了 try/catch，
 *       且它是"先更新 ref、再落盘"，所以<b>内存态照常工作</b>，只是关掉页面就没了。
 *       这也是这里不自己手写 `localStorage.getItem` 的原因之一。</li>
 * </ol>
 *
 * <p>另外做了<b>自愈</b>：一旦读出脏数据，顺手把清洗后的结果写回去。
 * 不然那条脏数据会一直躺在 localStorage 里，每次进首页都要重新解析失败一次。</p>
 */

import { computed, type ComputedRef } from 'vue'
import { useLocalStorageState } from 'vue-hooks-plus'

/** 存储键。带项目前缀，避免与同域下的其它应用（老门户、后台）撞车 */
export const SEARCH_HISTORY_KEY = 'tj:search-history'

/** 最多保留条数，超出淘汰最旧的 */
export const SEARCH_HISTORY_MAX = 10

/**
 * 单个关键词最多保留多少个字符。
 *
 * <p>截断只作用于<b>存进历史的那一份</b>，不改用户真正搜出去的关键词 ——
 * 用户粘一段 500 字的文本进来，我们照样按原文去搜（那是他的意图），
 * 但历史里只留前 30 个字，否则一条超长词能把下拉框撑爆、也能把 localStorage 塞满。</p>
 *
 * <p>30 是个"够用且安全"的值：常见课程名 10~20 字，实测面板里一行能放下约 12 个中文当量。</p>
 */
export const SEARCH_KEYWORD_MAX_LENGTH = 30

export interface UseSearchHistoryOptions {
  /** 存储键（默认 {@link SEARCH_HISTORY_KEY}） */
  key?: string
  /** 条数上限（默认 {@link SEARCH_HISTORY_MAX}） */
  max?: number
  /** 单条最长字符数（默认 {@link SEARCH_KEYWORD_MAX_LENGTH}） */
  maxLength?: number
}

/** 对外暴露的动作集合 */
export interface SearchHistoryController {
  /** 历史关键词，最新的在最前。只能通过下面三个方法修改，所以是只读类型 */
  history: ComputedRef<string[]>
  /** 记录一次搜索（空词忽略、重复词提到最前、超长截断、超量淘汰最旧） */
  remember: (word: string) => void
  /** 删除单条（面板里每项右侧那个 ×） */
  remove: (word: string) => void
  /** 清空全部 */
  clear: () => void
}

/**
 * 按"用户感知的一个字"截断，而不是按 UTF-16 码元。
 *
 * <p>为什么不能直接用 `word.slice(0, n)`：它按码元切，一个 emoji 由两个码元组成，
 * 截在第 1 个码元上就会留下半个字符（渲染成 `�`）。</p>
 *
 * <p>优先用 `Intl.Segmenter`（按<b>字素簇</b>切）：带肤色修饰符或 ZWJ 组合的 emoji
 * 会被当成一个整体，`👨‍👩‍👧` 这种也不会被拆成三段。老浏览器没有它时退回
 * `Array.from`（按<b>码点</b>切）—— 比 `slice` 安全，只是组合 emoji 会被拆开，
 * 属于可接受的降级。</p>
 */
const segmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : undefined

const truncate = (word: string, maxLength: number): string => {
  if (!segmenter) return Array.from(word).slice(0, maxLength).join('')

  const units: string[] = []
  for (const { segment } of segmenter.segment(word)) {
    if (units.length >= maxLength) break
    units.push(segment)
  }
  return units.join('')
}

/**
 * 把任意来源的数据收敛成"合法的历史列表"。
 *
 * <p>三件事一次做完：丢掉非字符串、去首尾空格与空串、去重（保序）、截断、截到上限。
 * 它同时服务于"从 localStorage 读"和"写回 localStorage"两条路径 ——
 * 一份规则两处用，才不会出现"写进去是干净的、读出来是脏的"这种错位。</p>
 *
 * @param input 未知来源的数据（可能来自 JSON.parse，也可能来自调用方）
 * @param max 条数上限
 * @param maxLength 单条最长字符数
 */
const normalizeList = (input: unknown, max: number, maxLength: number): string[] => {
  // 形状校验：不是数组就直接当成"没有历史"。绝不能在这里抛，否则调用方（computed）会崩
  if (!Array.isArray(input)) return []

  const result: string[] = []
  const seen = new Set<string>()
  for (const item of input) {
    // 脏数据里混进的数字 / null / 对象一律丢掉，而不是 String() 成 "[object Object]"
    if (typeof item !== 'string') continue
    const word = truncate(item.trim(), maxLength)
    if (!word || seen.has(word)) continue
    seen.add(word)
    result.push(word)
    if (result.length >= max) break
  }
  return result
}

/** 解析存储里的原始字符串；失败返回空数组（"降级为空历史"） */
const safeParse = (raw: string): unknown => {
  try {
    return JSON.parse(raw)
  } catch {
    return []
  }
}

/** 直接写回 localStorage（自愈用）。同样要 try/catch：隐私模式下 setItem 会抛 */
const writeRaw = (key: string, value: string): void => {
  try {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(key, value)
  } catch {
    // 写不进去就只能算了 —— 内存里那份仍然是好的，下次打开是空的而已
  }
}

/**
 * 搜索历史。
 *
 * <p>用法：`const { history, remember, remove, clear } = useSearchHistory()`。</p>
 */
export const useSearchHistory = (
  options: UseSearchHistoryOptions = {},
): SearchHistoryController => {
  const key = options.key ?? SEARCH_HISTORY_KEY
  const max = options.max ?? SEARCH_HISTORY_MAX
  const maxLength = options.maxLength ?? SEARCH_KEYWORD_MAX_LENGTH

  const [state, setState] = useLocalStorageState<string[]>(key, {
    defaultValue: [],
    /**
     * 读：脏数据在这里就被洗掉，进入响应式状态的一定是干净的 `string[]`。
     *
     * <p>顺手自愈 —— 只有真的不一致（脏数据 / 旧格式 / 超量）时才多一次写操作，
     * 正常路径上 `raw` 与重新序列化的结果完全相同，不发任何写。</p>
     */
    deserializer: (raw: string): string[] => {
      const normalized = normalizeList(safeParse(raw), max, maxLength)
      const clean = JSON.stringify(normalized)
      if (raw !== clean) writeRaw(key, clean)
      return normalized
    },
    /** 写：统一走同一套清洗规则，杜绝"调用方忘了截断"这类漏网 */
    serializer: (value: string[]): string => JSON.stringify(normalizeList(value, max, maxLength)),
  })

  /**
   * 对外暴露的历史。
   *
   * <p>再洗一遍不是不信任上面的 deserializer，而是因为 hook 的 setter 是
   * "先写 ref、再写磁盘"，磁盘那份经过 serializer、ref 那份没有 ——
   * 这里统一收口，模板里拿到的就永远是 `string[]`（也顺带兜住
   * "hook 返回的 ref 可能是 undefined"这个类型上的坑）。</p>
   */
  const history: ComputedRef<string[]> = computed(() => normalizeList(state.value, max, maxLength))

  /** 写回：先清洗再交给 hook（hook 会同时更新 ref 与 localStorage） */
  const write = (list: string[]): void => {
    setState(normalizeList(list, max, maxLength))
  }

  const remember = (word: string): void => {
    const normalized = truncate(word.trim(), maxLength)
    // 空关键词（纯空格 / 直接回车）不记录：存进去只会变成一条点不动的空标签
    if (!normalized) return
    // 去重 + 提到最前：先滤掉同名的旧记录，再往头上插一条，而不是追加第二条
    write([normalized, ...history.value.filter((item) => item !== normalized)])
  }

  const remove = (word: string): void => {
    write(history.value.filter((item) => item !== word))
  }

  const clear = (): void => {
    write([])
  }

  return { history, remember, remove, clear }
}
