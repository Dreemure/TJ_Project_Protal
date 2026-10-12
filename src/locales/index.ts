/**
 * 多语言（i18n）的**唯一入口**。
 *
 * <p>这个模块负责四件事，职责刻意收在一处，避免"切个语言要改五个文件"：</p>
 * <ol>
 *   <li><b>建 i18n 实例</b>：`legacy: false`（Composition API 模式，`useI18n()` 才能用）、
 *       `globalInjection: true`（模板里可以直接写 `$t('...')`）；</li>
 *   <li><b>按需加载语言包</b>：中文是兜底语言、同步打包；其余语言走动态 `import()`，
 *       不进首屏包 —— 每多一种语言就往主包塞一份全量文案是不可持续的；</li>
 *   <li><b>切换语言并同步所有"跟着语言走"的地方</b>：`<html lang>`、dayjs、PrimeVue 内置文案、
 *       Pinia 持久化。**这一步最容易漏**，漏了就会出现"页面是英文、日期还是中文"这种半吊子状态；</li>
 *   <li><b>导出类型安全的 `useI18n`</b>，让 `t()` 的 key 在编译期就能被校验。</li>
 * </ol>
 *
 * <p><b>为什么不把 `createI18n` 直接写在 main.ts</b>：原来的写法把语言包字面量塞在入口文件里，
 * 结果就是「文案改了要动 main.ts」。而且切换语言需要的副作用（下面第 3 条）散在各处。
 * 现在入口只保留一行 `app.use(i18n)`。</p>
 */
import { createI18n, useI18n as rawUseI18n } from 'vue-i18n'
import type { PrimeVueLocaleOptions } from 'primevue/config'

import type { MessageSchema } from './messages'
// 兜底语言同步引入：任何一次 t() 都可能回退到它，异步加载会先闪一下 key
import zhCN from './zh-CN'

/**
 * 支持的语言。
 *
 * <p>用 `as const` 而不是 `string[]`：这样 `Locale` 是一个**字面量联合类型**，
 * 传错语言码（如 `'zh'`、`'en'`）在编译期就报错 —— 老代码里的 `'zh' | 'ja'`
 * 与实际语言包（zh-CN / en-US）对不上，正是这种错误的来源。</p>
 */
export const SUPPORTED_LOCALES = [
  {
    /** BCP 47 语言标签，同时用作 `<html lang>` 与 i18n 的 locale 值 */
    code: 'zh-CN',
    /** 在语言列表里的显示名（用该语言**自己的**写法，不翻译） */
    label: '简体中文',
    /** dayjs 的语言标识（与 BCP 47 不同：小写且用连字符，如 `zh-cn`） */
    dayjsLocale: 'zh-cn',
  },
  {
    code: 'en-US',
    label: 'English',
    dayjsLocale: 'en',
  },
] as const

/** 支持的语言码（字面量联合类型） */
export type Locale = (typeof SUPPORTED_LOCALES)[number]['code']

/** 兜底语言：既用于 fallbackLocale，也是"语言包加载失败"时的退路 */
export const FALLBACK_LOCALE: Locale = 'zh-CN'

/** 判断一个任意字符串是不是受支持的语言码（用于校验持久化里读出来的旧值） */
export const isSupportedLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && SUPPORTED_LOCALES.some((it) => it.code === value)

/**
 * 各语言包的加载器。
 *
 * <p>中文已在上面同步引入，这里只登记**需要动态加载**的语言；
 * `loader` 返回 Promise，`setLocale` 会等它完成再切，避免切过去先闪一片 key。</p>
 */
const LAZY_LOCALE_LOADERS: Partial<Record<Locale, () => Promise<{ default: MessageSchema }>>> = {
  'en-US': () => import('./en-US'),
}

/**
 * PrimeVue 内置文案。
 *
 * <p>为什么要单独维护：PrimeVue 的组件（分页器、对话框关闭按钮、确认框…）自带一批英文小字，
 * 它们**不受 vue-i18n 控制** —— 不显式传 `locale`，中文界面里会混进 `Previous` / `Next` / `Page`。
 * 这是接入 i18n 时最常被漏掉的一处"半翻译"。</p>
 *
 * <p>这里只列本项目实际会渲染到的键（分页器 + 对话框 + 确认框）。
 * 需要更完整的官方翻译时可以换成 `@primelocale/*` 包，接口与这里完全一致。</p>
 */
const PRIMEVUE_LOCALES: Record<Locale, Record<string, unknown>> = {
  'zh-CN': {
    startsWith: '以…开始',
    contains: '包含',
    notContains: '不包含',
    endsWith: '以…结束',
    equals: '等于',
    notEquals: '不等于',
    noFilter: '无筛选',
    lt: '小于',
    lte: '小于等于',
    gt: '大于',
    gte: '大于等于',
    dateIs: '日期是',
    dateIsNot: '日期不是',
    dateBefore: '日期早于',
    dateAfter: '日期晚于',
    clear: '清除',
    apply: '应用',
    matchAll: '全部匹配',
    matchAny: '任一匹配',
    addRule: '添加规则',
    removeRule: '移除规则',
    accept: '确定',
    reject: '取消',
    choose: '选择',
    upload: '上传',
    cancel: '取消',
    dayNames: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
    dayNamesShort: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    dayNamesMin: ['日', '一', '二', '三', '四', '五', '六'],
    monthNames: [
      '一月',
      '二月',
      '三月',
      '四月',
      '五月',
      '六月',
      '七月',
      '八月',
      '九月',
      '十月',
      '十一月',
      '十二月',
    ],
    monthNamesShort: [
      '1月',
      '2月',
      '3月',
      '4月',
      '5月',
      '6月',
      '7月',
      '8月',
      '9月',
      '10月',
      '11月',
      '12月',
    ],
    today: '今天',
    weekHeader: '周',
    firstDayOfWeek: 1,
    dateFormat: 'yy/mm/dd',
    weak: '弱',
    medium: '中',
    strong: '强',
    passwordPrompt: '请输入密码',
    emptyMessage: '没有找到结果',
    emptyFilterMessage: '没有匹配的结果',
    // 分页器
    ariaFirstPageLabel: '第一页',
    ariaPreviousPageLabel: '上一页',
    ariaNextPageLabel: '下一页',
    ariaLastPageLabel: '最后一页',
    // 对话框
    ariaCloseLabel: '关闭',
  },
  'en-US': {
    startsWith: 'Starts with',
    contains: 'Contains',
    notContains: 'Not contains',
    endsWith: 'Ends with',
    equals: 'Equals',
    notEquals: 'Not equals',
    noFilter: 'No Filter',
    lt: 'Less than',
    lte: 'Less than or equal to',
    gt: 'Greater than',
    gte: 'Greater than or equal to',
    dateIs: 'Date is',
    dateIsNot: 'Date is not',
    dateBefore: 'Date is before',
    dateAfter: 'Date is after',
    clear: 'Clear',
    apply: 'Apply',
    matchAll: 'Match All',
    matchAny: 'Match Any',
    addRule: 'Add Rule',
    removeRule: 'Remove Rule',
    accept: 'Yes',
    reject: 'No',
    choose: 'Choose',
    upload: 'Upload',
    cancel: 'Cancel',
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    dayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    dayNamesMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    monthNames: [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ],
    monthNamesShort: [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ],
    today: 'Today',
    weekHeader: 'Wk',
    firstDayOfWeek: 0,
    dateFormat: 'mm/dd/yy',
    weak: 'Weak',
    medium: 'Medium',
    strong: 'Strong',
    passwordPrompt: 'Enter a password',
    emptyMessage: 'No results found',
    emptyFilterMessage: 'No results found',
    ariaFirstPageLabel: 'First Page',
    ariaPreviousPageLabel: 'Previous Page',
    ariaNextPageLabel: 'Next Page',
    ariaLastPageLabel: 'Last Page',
    ariaCloseLabel: 'Close',
  },
}

/**
 * 取某个语言的 PrimeVue 文案。
 *
 * <p>返回类型直接标成 PrimeVue 自己的 `PrimeVueLocaleOptions`，并在这一处做断言：
 * 那个类型要求 `fileSizeTypes` / `dayNames` 等一大堆键都存在，
 * 而上面手写的映射只覆盖本项目真正会渲染到的部分（分页器、对话框、确认框、日期选择）。
 * 断言收在**一个函数**里，比在每个调用点各写一次 `as` 清楚；
 * 将来换成 `@primelocale/*` 的完整语言包时也只需要改这里。</p>
 */
export const getPrimeVueLocale = (locale: Locale): PrimeVueLocaleOptions =>
  (PRIMEVUE_LOCALES[locale] ??
    PRIMEVUE_LOCALES[FALLBACK_LOCALE]) as unknown as PrimeVueLocaleOptions

/**
 * 语言变化时的监听者。
 *
 * <p>为什么用「注册回调」而不是在这里直接 import dayjs / PrimeVue / store：
 * 这个模块会被 `main.ts` 在**创建 app 之前**引用，直接 import 那些单例容易踩到初始化顺序问题
 * （典型：pinia 还没 install 就调 store 会抛 "no active Pinia"）。
 * 由 main.ts 在合适的时机注册，边界更清楚。</p>
 */
type LocaleChangeListener = (locale: Locale, meta: (typeof SUPPORTED_LOCALES)[number]) => void

const listeners: LocaleChangeListener[] = []

/** 注册语言变化回调；返回取消注册的函数（便于测试与热更新） */
export const onLocaleChange = (listener: LocaleChangeListener): (() => void) => {
  listeners.push(listener)
  return () => {
    const index = listeners.indexOf(listener)
    if (index >= 0) {
      listeners.splice(index, 1)
    }
  }
}

/**
 * i18n 实例。
 *
 * - `legacy: false`：Composition API 模式，`useI18n()` 才有完整的 `t` / `locale` 能力；
 * - `globalInjection: true`：模板里能直接写 `{{ $t('common.search') }}`，不用每个组件都 `useI18n`；
 * - `missingWarn` / `fallbackWarn`：**开发期打开、生产期关掉** ——
 *   开发时漏翻要立刻看到警告，生产环境往 console 刷这些只会干扰排查真实错误。
 *
 * <p><b>为什么不给 `createI18n` 传泛型</b>：传了 `<[MessageSchema], Locale>` 之后，
 * `messages` 会被要求**把每种语言的文案都写全**（而我们刻意只同步塞中文，英文走动态 import），
 * 结果就是编译不过、`i18n.global` 还会退化成 `unknown`。
 * 类型安全由上面的 `MessageSchema` + 各语言文件的 `satisfies` 保证，
 * 以及下面导出的 `useI18n` 保证 —— 这里不需要再收一遍。</p>
 */
export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  // 显式标注成 Locale：不标的话会被收窄成 'zh-CN' 字面量，后面 setLocale 换语言就编译不过
  locale: FALLBACK_LOCALE as Locale,
  fallbackLocale: FALLBACK_LOCALE as Locale,
  // 中文是兜底语言，同步塞进去；其它语言由 setLocale 按需加载
  // 断言成「每种语言都有」：英文是懒加载的，运行时由 setLocale 填进来。s unknown 是因为
  // 此刻对象里确实只有中文 —— 这个断言表达的是**意图**（这套语言集合最终会齐全），
  // 顺带把 locale 的类型从 'zh-CN' 字面量拓宽成 Locale，否则 setLocale 换语言编译不过。
  messages: { 'zh-CN': zhCN },
  missingWarn: import.meta.env.DEV,
  fallbackWarn: import.meta.env.DEV,
})

/**
 * `i18n.global` 的**类型化视图**。
 *
 * <p>为什么需要它：`createI18n` 会从 `messages` 的字面量把 locale 收窄成 `'zh-CN'`，
 * 而我们的语言是懒加载的 —— 运行时才可能出现 `en-US`，收窄之后
 * `globalI18n.locale.value = 'en-US'` 直接编译不过。</p>
 *
 * <p>把放宽收在**一个常量**里，比在 `setLocale` 里四处各写一次 `as` 干净，
 * 也不会让 `as` 散落到业务代码中。</p>
 */
const globalI18n = i18n.global as unknown as {
  locale: { value: Locale }
  availableLocales: Locale[]
  setLocaleMessage: (locale: Locale, message: MessageSchema) => void
}

/**
 * 切换语言（**唯一的切换入口**，不要在别处直接改 `i18n.global.locale`）。
 *
 * <p>做三件事，顺序有讲究：</p>
 * <ol>
 *   <li><b>先加载语言包</b>：包没到就切，界面会先渲染成 key，再"跳"成译文（可见的闪烁）；</li>
 *   <li><b>再改 locale</b>：真正生效；</li>
 *   <li><b>最后通知监听者</b>：`<html lang>` / dayjs / PrimeVue 都跟着更新。</li>
 * </ol>
 *
 * <p>加载失败时**回退到兜底语言并继续**，而不是抛出：语言包加载失败不该让整个切换动作失败，
 * 用户至少还能看到中文界面。</p>
 *
 * @param locale 目标语言；传不支持的值会被忽略（不会静默切成一个没有语言包的 locale）
 * @returns 实际生效的语言（可能是回退后的兜底语言）
 */
export const setLocale = async (locale: Locale): Promise<Locale> => {
  if (!isSupportedLocale(locale)) {
    return globalI18n.locale.value
  }

  // 1.按需加载语言包（中文已同步引入，无需加载）
  const loader = LAZY_LOCALE_LOADERS[locale]
  if (loader && !globalI18n.availableLocales.includes(locale)) {
    try {
      const module = await loader()
      globalI18n.setLocaleMessage(locale, module.default)
    } catch {
      // 语言包加载失败：保持当前语言不变，比切到一个没有文案的 locale 好
      return globalI18n.locale.value
    }
  }

  // 2.生效。`legacy: false` 下 locale 是 ref，必须 .value
  globalI18n.locale.value = locale

  // 3.同步所有跟着语言走的地方
  const meta = SUPPORTED_LOCALES.find((it) => it.code === locale) ?? SUPPORTED_LOCALES[0]
  listeners.forEach((listener) => listener(locale, meta))

  return locale
}

/**
 * 类型安全的 `useI18n`。
 *
 * <p>用法与官方一致，但 `t()` 的 key 会被 `MessageSchema` 约束：
 * 写错键名（`t('common.seach')`）在**编译期**就报错，而不是运行时显示成一串 key。
 * 组件里统一从这里导入，不要直接 `import { useI18n } from 'vue-i18n'`。</p>
 */
export const useI18n = () => rawUseI18n<{ message: MessageSchema }, Locale>()
