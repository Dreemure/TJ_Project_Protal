/**
 * Vitest 全局环境垫片（`vitest.config.ts` 的 `test.setupFiles` 指向这里）。
 *
 * <p>职责：把 jsdom 缺的、而**第三方组件在挂载时就会调用**的浏览器 API 补上。
 * 不补的话，任何渲染到这些组件的测试都会以 `TypeError: xxx is not a function` 失败 ——
 * 报错落在 node_modules 里，看起来像"组件坏了"，实际是测试环境不完整。</p>
 */

/**
 * `window.matchMedia`。
 *
 * <p>jsdom 没实现它（属于"没有真实排版引擎就无法模拟"的那一类 API，jsdom 明确不打算补）。
 * 而 PrimeVue 的 `Select` / `Drawer` 等组件在 `mounted` 里就会用它监听
 * "窗口方向变化"（`(orientation: landscape)`）—— 我们自己的 `LanguageSwitch`
 * 用了 `Select`，于是整个布局测试直接炸在 matchMedia 上。</p>
 *
 * <p>返回的对象只需满足组件读取的几个字段：`matches`、`media`，
 * 以及 `addEventListener` / `removeEventListener` / `addListener` / `removeListener`
 * （新旧两套 API 都有可能被调用，所以都提供）。</p>
 */
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList => {
    const list = {
      matches: false,
      media: query,
      onchange: null,
      // 下面几个都是"注册了但不会触发"的空实现：测试里不需要真的响应方向变化
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }
    return list as unknown as MediaQueryList
  }
}
