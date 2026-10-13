import { defineConfig, presetWind3, transformerVariantGroup } from 'unocss'

/**
 * UnoCSS 配置。
 *
 * 现状说明：本文件此前是空配置，而 `unocss` 的 `defineConfig` 只是恒等函数、
 * **不会**自动注入任何 preset，所以此前模板里的 `relative` / `min-w-[100vh]` /
 * `fx-fd-col` 全都不会生成样式。这里显式补齐 preset。
 *
 * 设计约定（详见 docs/migration-conventions.md）：
 *   1. 颜色统一走 CSS 变量（定义在 src/assets/scss/base.scss 的 :root），
 *      这样 UnoCSS 工具类、PrimeVue 主题、手写样式共用同一套色板。
 *   2. 老项目 style/index.scss 里的「原子化 class」全部改由这里的 shortcuts 实现，
 *      迁移过来的模板可以继续用这些类名，但落地产物是 UnoCSS 工具类。
 *   3. 新写代码优先用原生工具类；只有品牌语义（按钮等）才用 shortcut。
 */
export default defineConfig({
  presets: [presetWind3()],

  transformers: [
    // 支持 `hover:(bg-main text-white)` 这类分组写法
    transformerVariantGroup(),
  ],

  theme: {
    colors: {
      // ===== 主题色（与 :root 里的 --color-* 一一对应）=====
      main: 'var(--color-main)',
      hover: 'var(--color-hover)',
      active: 'var(--color-active)',
      success: 'var(--color-success)',
      warning: 'var(--color-warning)',
      danger: 'var(--color-error)',
      'danger-hover': 'var(--color-error1)',
      'danger-active': 'var(--color-error2)',
      'danger-soft': 'var(--color-error3)',

      // ===== 背景 / 分割线 =====
      surface: 'var(--color-background1)',
      'surface-2': 'var(--color-background2)',
      'surface-3': 'var(--color-background3)',
      'surface-4': 'var(--color-background4)',
      'surface-5': 'var(--color-background5)',
      'surface-6': 'var(--color-background6)',

      // ===== 文字层级 =====
      ink: 'var(--color-font1)',
      'ink-2': 'var(--color-font2)',
      'ink-3': 'var(--color-font3)',
      'ink-4': 'var(--color-font4)',
      'ink-5': 'var(--color-font5)',
      'ink-7': 'var(--color-font7)',

      // 视频播放页专用深色文字
      'dim-1': 'var(--color-ft1)',
      'dim-2': 'var(--color-ft2)',

      /**
       * ⚠️ 这两个必须写**字面量**，不能写 `var(--color-white)`。
       *
       * <p>原因：UnoCSS 的透明度修饰符（`bg-white/45`）是这样实现的 ——
       * 它把颜色拆成通道再拼 `rgb(... / <alpha>)`。如果 token 的值是
       * **CSS 变量引用**，它没法往变量里注入 alpha，于是**整个修饰符被静默丢弃**：</p>
       *
       * <pre>
       * bg-white/45  →  background-color: var(--color-white)   ← 45% 没了
       * bg-white/70  →  background-color: var(--color-white)   ← 与上面完全相同
       * </pre>
       *
       * <p>不报错、不警告，只是"写了没用"。本项目已经因此踩过一次：
       * 轮播指示点同时写了 `bg-white/45` 与 `bg-white/70`，
       * 两个类编译结果一模一样，于是**切到哪一张点都不换色**。</p>
       *
       * <p>换成字面量后渲染结果**完全不变**（`--color-white` 本身就是 `#ffffff`），
       * 但 `/45`、`/70` 这类修饰符开始真正生效。</p>
       *
       * <p>⚠️ 代价：这两个 token 不再跟随 `base.scss` 里的 CSS 变量。
       * 将来若要给 white/black 做主题切换（比如深色模式），
       * **必须同时改这里和 `base.scss`**，否则工具类与 SCSS 会不一致。
       * （`base.scss` 里的变量仍要保留：另有 8 处 SCSS 直接引用它。）</p>
       */
      white: '#ffffff',
      black: '#000000',
    },

    breakpoints: {
      // 老项目是 1220px 固定宽桌面布局；这里补移动端断点
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1220px',
      '2xl': '1440px',
    },
  },

  shortcuts: [
    // ============================================================
    //  flex 布局（沿用老项目类名）
    // ============================================================
    ['fx', 'flex'],
    ['fx-fd-col', 'flex flex-col'],
    ['fx-fd-row', 'flex flex-row'],
    ['fx-1', 'flex-1'],
    ['fx-sb', 'w-full flex justify-between'],
    ['fx-ct', 'flex justify-center items-center'],
    ['fx-cl-ct', 'flex flex-col justify-center items-center'],
    ['fx-al-ct', 'flex items-center'],
    ['fx-wp', 'flex flex-wrap justify-between'],

    // ============================================================
    //  定位
    // ============================================================
    ['pt-rt', 'relative'],
    ['pt-at', 'absolute'],
    ['pt-fx', 'fixed'],

    // ============================================================
    //  外边距（沿用老项目命名，数值与原样式一致）
    // ============================================================
    ['marg-bt-0', 'mb-0'],
    ['marg-bt-10', 'mb-10px'],
    ['marg-bt-15', 'mb-15px'],
    ['marg-bt-20', 'mb-20px'],
    ['marg-bt-40', 'mb-40px'],
    ['marg-rt-10', 'mr-10px'],
    ['marg-rt-15', 'mr-15px'],
    ['marg-rt-20', 'mr-20px'],
    ['marg-lr-40', 'mx-15px'],
    ['marg-0', 'm-0'],

    // ============================================================
    //  内边距
    // ============================================================
    ['pd-10', 'p-10px'],
    ['pd-tp-10', 'pt-10px'],
    ['pd-tp-20', 'pt-20px'],
    ['pd-tp-30', 'pt-30px'],
    ['pd-bt-10', 'pb-10px'],
    ['pd-bt-20', 'pb-20px'],
    ['pd-lf-10', 'pl-10px'],
    ['pd-rt-10', 'pr-10px'],
    ['pd-lr-10', 'px-10px'],

    // ============================================================
    //  字号 / 字重 / 文字色
    // ============================================================
    ['ft-12', 'text-12px'],
    ['ft-14', 'text-14px'],
    ['ft-16', 'text-16px'],
    ['ft-18', 'text-18px'],
    ['ft-20', 'text-20px'],
    ['ft-wt-400', 'font-400'],
    ['ft-wt-500', 'font-500'],
    ['ft-wt-600', 'font-600'],
    ['ft-wt-700', 'font-700'],
    ['ft-cl-1', 'text-ink'],
    ['ft-cl-2', 'text-ink-2'],
    ['ft-cl-des', 'text-ink-3'],
    ['ft-cl-err', 'text-danger'],
    ['ft-cl-wt', 'text-white'],
    ['ft-cl-main', 'text-main'],

    // ============================================================
    //  背景 / 圆角 / 光标
    // ============================================================
    ['bg', 'bg-surface'],
    ['bg-wt', 'bg-white'],
    ['br-8', 'rounded-8px'],
    ['br-2', 'rounded-2px'],
    ['br-4', 'rounded-4px'],
    ['bd-non', 'border-none'],
    ['cur-pt', 'cursor-pointer'],
    ['cur-na', 'cursor-not-allowed'],

    // 公共头像图
    ['img', 'w-24px h-24px rounded-full mr-10px object-cover'],

    // ============================================================
    //  按钮（老项目用 div 拼的按钮，语义化收口到 shortcut）
    // ============================================================
    [
      'bt',
      'block w-full leading-35px text-16px bg-main text-white rounded-2px text-center cursor-pointer select-none hover:bg-hover active:bg-active',
    ],
    [
      'bt-grey',
      'block w-full leading-35px text-16px bg-surface-3 text-ink rounded-2px text-center cursor-pointer select-none hover:(bg-hover text-white) active:(bg-active text-white)',
    ],
    [
      'bt-grey1',
      'block w-full leading-35px text-16px bg-surface-3 text-ink rounded-2px text-center cursor-pointer select-none hover:bg-surface-6 active:bg-surface-6',
    ],
    [
      'bt-grey2',
      'text-ink cursor-pointer select-none hover:(bg-[#8E9BA5] text-white) active:(bg-ink text-white)',
    ],
    [
      'bt-red',
      'text-white bg-danger cursor-pointer select-none hover:bg-danger-hover active:bg-danger-active',
    ],
    [
      'bt-red1',
      'text-danger bg-danger-soft cursor-pointer select-none hover:(bg-danger-hover text-white) active:(bg-danger-active text-white)',
    ],
    [
      'bt-wt',
      'text-ink bg-white px-20px py-5px cursor-pointer select-none hover:bg-surface-3 active:bg-surface-4',
    ],
    ['bt-round', 'rounded-40px'],
    ['bt-dis', 'bg-ink-7 cursor-not-allowed hover:bg-ink-7 active:bg-ink-7'],

    // 文字按钮
    ['font-bt', 'text-main cursor-pointer hover:text-hover active:text-hover'],
    ['font-bt1', 'text-main cursor-pointer hover:text-main active:text-active'],
    ['font-bt2', 'text-ink cursor-pointer hover:text-main active:text-main'],
    ['font-bt3', 'cursor-pointer hover:(bg-[#8E9BA5] text-white) active:(bg-ink text-white)'],
    ['font-bt4', 'text-ink-3 cursor-pointer hover:text-main active:text-main'],

    // ============================================================
    //  常用组合
    // ============================================================
    ['text-ellipsis-1', 'truncate'],
    ['text-ellipsis-2', 'line-clamp-2'],
    ['text-ellipsis-3', 'line-clamp-3'],
    ['card', 'bg-white rounded-4px'],
    ['card-pad', 'card p-20px'],
    ['divider-b', 'border-b border-solid border-surface-2'],
  ],

  preflights: [
    {
      // 全局最小兜底：移动端字体缩放与图片自适应
      getCSS: () => `
        html { -webkit-text-size-adjust: 100%; }
        img { max-width: 100%; }
      `,
    },
  ],

  // 不配 safelist：本项目所有 shortcut 都是模板里静态写死的类名，
  // UnoCSS 能静态扫描到。加了 safelist 反而会把无用样式塞进每个页面，
  // 并且会让 `src/__tests__/unoClasses.spec.ts` 的「类名有效性校验」失效
  // （任何 token 都会带上 safelist 的 CSS，导致校验永远通过）。
})
