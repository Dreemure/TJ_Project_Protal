import { flushPromises, mount } from '@vue/test-utils'
import { useBoolean, useDebounceFn, useLockFn, useRequest, useToggle } from 'vue-hooks-plus'
import { describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

// 从 `@/api/types` 而不是 `@/utils/request` 导入：
// 后者会创建 axios 实例并 import `@/router`（依赖 virtual:generated-layouts），
// 在 vitest 里会直接报虚拟模块无法解析。
import { unwrapData, type ApiResponse } from '../api/types'

/**
 * 验证 `vue-hooks-plus` 在本项目的可用性，以及「useRequest + unwrapData」
 * 这个组合能否替代页面里手写的 `ref(loading) + try/catch/finally`。
 *
 * 这组测试的作用是给后续重构兜底：只有它绿了，才敢把 20+ 个页面的数据请求
 * 统一换成 useRequest。
 */

/** 挂载一个只执行 setup 的组件，把 setup 的返回值拿出来断言 */
function mountSetup<T>(setup: () => T): T {
  let captured!: T
  mount(
    defineComponent({
      setup() {
        captured = setup()
        return () => h('div')
      },
    }),
  )
  return captured
}

describe('vue-hooks-plus 可用性', () => {
  it('useRequest + unwrapData：自动执行、loading 收敛、data 自动解包', async () => {
    const service = vi.fn<() => Promise<ApiResponse<number[]>>>(async () => ({
      code: 200,
      data: [1, 2, 3],
    }))

    const { loading, data, error } = mountSetup(() =>
      useRequest(service, { formatResult: unwrapData }),
    )

    // 默认自动执行
    expect(service).toHaveBeenCalledTimes(1)
    expect(loading.value).toBe(true)

    await flushPromises()

    expect(loading.value).toBe(false)
    expect(error.value).toBeUndefined()
    // 拿到的是解包后的业务数据，而不是整个 { code, msg, data }
    expect(data.value).toEqual([1, 2, 3])
  })

  it('useRequest：请求失败时 loading 收敛且 error 被记录（不抛到组件外）', async () => {
    const service = vi.fn<() => Promise<ApiResponse<number[]>>>(async () => {
      throw new Error('网络异常')
    })

    const { loading, data, error } = mountSetup(() =>
      useRequest(service, { formatResult: unwrapData }),
    )

    await flushPromises()

    expect(loading.value).toBe(false)
    expect(data.value).toBeUndefined()
    expect(error.value).toBeInstanceOf(Error)
  })

  it('useRequest：manual 模式下手动 run，并支持 refresh 重跑', async () => {
    let call = 0
    const service = vi.fn<() => Promise<ApiResponse<string>>>(async () => {
      call += 1
      return { code: 200, data: `第${call}次` }
    })

    const { data, loading, run, refresh } = mountSetup(() =>
      useRequest(service, { manual: true, formatResult: unwrapData }),
    )

    // manual：挂载时不执行
    expect(service).not.toHaveBeenCalled()
    expect(loading.value).toBe(false)

    run()
    await flushPromises()
    expect(data.value).toBe('第1次')

    refresh()
    await flushPromises()
    expect(data.value).toBe('第2次')
  })

  it('useBoolean / useToggle：可替代手写的布尔状态', () => {
    const [visible, { setTrue, setFalse, toggle }] = mountSetup(() => useBoolean(false))
    expect(visible.value).toBe(false)
    setTrue()
    expect(visible.value).toBe(true)
    toggle()
    expect(visible.value).toBe(false)
    setFalse()
    expect(visible.value).toBe(false)

    const [flag, { toggle: toggleFlag }] = mountSetup(() => useToggle(false))
    toggleFlag()
    expect(flag.value).toBe(true)
  })

  it('useLockFn：并发调用只放行一次（防重复提交）', async () => {
    const task = vi.fn<() => Promise<string>>(
      () =>
        new Promise<string>((resolve) => {
          setTimeout(() => resolve('done'), 10)
        }),
    )

    const locked = mountSetup(() => useLockFn(task))

    // 同时发起三次，只有第一次真正执行
    const results = await Promise.all([locked(), locked(), locked()])
    expect(task).toHaveBeenCalledTimes(1)
    expect(results.filter((r) => r === 'done')).toHaveLength(1)
    expect(results.filter((r) => r === undefined)).toHaveLength(2)
  })

  it('useDebounceFn：连续调用只执行最后一次', async () => {
    vi.useFakeTimers()
    try {
      const fn = vi.fn<(value: number) => void>()
      const { run } = mountSetup(() => useDebounceFn(fn, { wait: 100 }))

      run(1)
      run(2)
      run(3)
      expect(fn).not.toHaveBeenCalled()

      vi.advanceTimersByTime(150)
      expect(fn).toHaveBeenCalledTimes(1)
      expect(fn).toHaveBeenCalledWith(3)
    } finally {
      vi.useRealTimers()
    }
  })
})
