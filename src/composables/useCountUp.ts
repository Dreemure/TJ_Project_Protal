/**
 * 数字滚动（工作台 / 统计类数字）。
 *
 * <p>典型用法：</p>
 *
 * <pre>
 * const { el, text, play } = useCountUp(() =&gt; count.value)
 * // 模板：&lt;span ref="el"&gt;{{ text }}&lt;/span&gt;
 * // 数据到达后：play()
 * </pre>
 *
 * <p>⚠️ 模板里写 `ref="el"`（**字符串**形式）而不是 `:ref="el"`：
 * `&lt;script setup&gt;` 会把同名 ref 变量与字符串 ref 自动关联，写字符串更不容易出错。</p>
 *
 * <p><b>为什么要包一层而不是直接 `countUp(gsap, value, setter)`</b>：</p>
 * <ul>
 *   <li>数字是**异步**到达的（接口回来才知道总数），所以必须能在值变化后重播；</li>
 *   <li>卸载时要把 tween kill 掉，否则旧 tween 继续写已卸载 DOM（GSAP 最经典的泄漏点）。</li>
 * </ul>
 */

import { nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'

import { countUp, createAnimationScope, type AnimationScope } from '@/utils/animation'

export interface UseCountUpOptions {
  /** 时长（秒） */
  duration?: number
  /** 小数位 */
  decimals?: number
  /** 是否立即播放（默认 false：等数据到达后调用 `play()`） */
  immediate?: boolean
  /**
   * 数据源。传入后它的每次变化都会自动重播（并先跳到 0）。
   *
   * <p>不传则需要手动调 `play()`。两种都支持是因为"切换分类后重置计数"和
   * "分页累加时不想重播"是两种合理需求。</p>
   */
  source?: Ref<number | undefined>
}

export interface UseCountUpReturn {
  /** 绑到数字所在元素上的模板 ref：模板里写 `ref="el"` */
  el: Ref<Element | null>
  /** 当前应显示的文本（动画过程中逐帧更新） */
  text: Ref<string>
  /** 从 0 播到当前值 */
  play: () => void
}

export const useCountUp = (
  getValue: () => number | undefined,
  options: UseCountUpOptions = {},
): UseCountUpReturn => {
  const el = ref<Element | null>(null)
  const text = ref(String(Math.max(0, Math.trunc(Number(getValue() ?? 0)))))
  const decimals = options.decimals ?? 0

  /** 作用域（懒创建，因为要等元素挂载） */
  let scope: AnimationScope | null = null
  /** 当前 tween 的停止函数（每轮播完都要换，旧的必须停） */
  let stop: (() => void) | null = null
  let disposed = false

  const format = (value: number): string =>
    decimals > 0 ? value.toFixed(decimals) : String(Math.round(value))

  const play = (): void => {
    if (disposed) return
    // 先停上一轮：否则快速切换分类时会有两个 tween 同时在写同一个 textContent
    stop?.()
    stop = null

    const run = async (): Promise<void> => {
      if (!scope) {
        // ⚠️ 必须先等一个 tick 再取元素。
        // 数字所在的元素通常是 `v-if="!loading"` 控制的：数据到达 → watcher 触发（pre 阶段）
        // → 此时 DOM 还是"加载中"那一版，`el.value` 是 null，直接建作用域会返回 null
        // 并且**从此不再重试**，表现为"接口返回了 39 条，页面上却写着共 0 门课程"。
        if (!el.value) await nextTick()
        if (disposed) return
        scope = await createAnimationScope(el.value)
        if (!scope) {
          // 动效不可用（GSAP 异步 chunk 加载失败 / 单测的 jsdom）：
          // 直接写终值。"数字滚动"只是装饰，绝不能因为装饰失败而让页面一直显示 0。
          text.value = format(Number(getValue() ?? 0))
          return
        }
      }
      if (disposed) return

      stop = countUp(
        scope.gsap,
        Number(getValue() ?? 0),
        (current) => {
          text.value = format(current)
        },
        { duration: options.duration, decimals },
        scope.reduced,
      )
      // countUp 返回的是"停止函数"，包成 { kill } 挂进作用域，跟 tween 走同一套清理
      scope.track({ kill: stop })
    }

    void run()
  }

  if (options.source) {
    watch(options.source, () => {
      // 数据源变化（切换分类 / 排序）：先把数字归零再滚，避免"从上一批的总数滚到这一批"
      text.value = format(0)
      play()
    })
  }

  onBeforeUnmount(() => {
    disposed = true
    stop?.()
    stop = null
    scope?.revert()
    scope = null
  })

  if (options.immediate) play()

  return { el, text, play }
}
