<script setup lang="ts">
/**
 * 语言切换器。
 *
 * <p>职责只有一件：把"用户选了哪个语言"交给 store 的 `switchLanguage`，
 * 自己**不碰** i18n 实例 —— 切换语言要同步 `<html lang>` / dayjs / PrimeVue 三处副作用，
 * 那些都在 `@/locales` 与 `main.ts` 里集中处理（见 `docs/i18n.md`）。
 * 组件自己改 locale 是这类需求最常见的 bug 来源：页面文字切了、日期和分页器还是旧语言。</p>
 *
 * <h3>为什么不用 PrimeVue 的 Select</h3>
 * <p>头部这一行只有 60px 高，Select 默认高度约 40px，靠一堆 `:deep()` 把它压到 28px 之后
 * 视觉仍然是个"表单控件"：方角下拉 + 右侧三角，和导航栏里其它文字项（购物车 / 学习中心）
 * 放一起很突兀。这里自绘一个<b>胶囊按钮 + 悬浮面板</b>：收起时只占一个图标位，
 * 展开时才显示完整语言名，与导航区其它项的视觉重量对齐。</p>
 *
 * <h3>交互要点</h3>
 * <ul>
 *   <li>切换期间置 `switching`，避免连点导致语言包并发加载；</li>
 *   <li>目标语言与当前相同时直接返回，不发多余请求、也不弹提示；</li>
 *   <li>当前语言在面板里打勾并禁用点击（"已经选了这个"不该再有反馈）；</li>
 *   <li>`↑`/`↓` 可以在列表里移动并回车选中，`Esc` 关闭；点击组件外部也会关闭。</li>
 * </ul>
 */
import { computed, ref, watch } from 'vue'
import { useEventListener } from 'vue-hooks-plus'

import { useI18n } from '@/locales'
import type { Locale } from '@/locales'
import { useLanguageStore } from '@/stores/language'
import { getToast } from '@/utils/primevue-feedback'

const langStore = useLanguageStore()
const { t } = useI18n()

/** 切换中：语言包是动态 import 的，切过去要等它到 */
const switching = ref(false)
/** 面板是否展开 */
const open = ref(false)
/** 键盘高亮下标（-1 表示没有高亮，此时回车不做任何事） */
const activeIndex = ref(-1)

const rootRef = ref<HTMLElement | null>(null)

/**
 * 收起状态显示的短标签。
 *
 * <p>头部是横向空间最紧张的地方，不能把「简体中文」四个字常驻在那儿 ——
 * 英文环境下更糟（`English` 比中文宽），会把"学习中心"挤到换行。
 * 所以收起时只显示一个 2 字符的短码，完整语言名放在 `title`/`aria-label` 与展开面板里。</p>
 */
const shortLabel = computed(() => (langStore.language === 'zh-CN' ? '中' : 'EN'))

const currentLabel = computed(
  () => langStore.options.find((it) => it.code === langStore.language)?.label ?? '',
)

/** 高亮项对应的语言码；用于键盘回车选中 */
const activeOption = computed<Locale | undefined>(() => langStore.options[activeIndex.value]?.code)

const change = async (next: Locale): Promise<void> => {
  close()
  if (next === langStore.language || switching.value) {
    return
  }
  switching.value = true
  try {
    // 返回值是**实际生效**的语言：语言包加载失败时会回退，所以提示文案要按它来写，
    // 不能想当然地提示「已切换到 next」
    const applied = await langStore.switchLanguage(next)
    const meta = langStore.options.find((it) => it.code === applied)
    getToast()?.add({
      severity: 'success',
      summary: t('language.switched', { language: meta?.label ?? applied }),
      life: 2000,
    })
  } finally {
    switching.value = false
  }
}

const toggle = (): void => {
  open.value = !open.value
  activeIndex.value = open.value
    ? langStore.options.findIndex((it) => it.code === langStore.language)
    : -1
}

const close = (): void => {
  open.value = false
  activeIndex.value = -1
}

/** 键盘导航：`↓`/`↑` 移动高亮，`Enter` 选中，`Esc` 关闭 */
const onKeydown = (event: KeyboardEvent): void => {
  if (!open.value) {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      open.value = true
      activeIndex.value = langStore.options.findIndex((it) => it.code === langStore.language)
    }
    return
  }

  if (event.key === 'Escape') {
    close()
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    if (activeOption.value) void change(activeOption.value)
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return

  event.preventDefault()
  const total = langStore.options.length
  if (total === 0) return
  activeIndex.value =
    event.key === 'ArrowDown'
      ? (activeIndex.value + 1) % total
      : (activeIndex.value - 1 + total) % total
}

/** 点击组件外部关闭面板 */
useEventListener('click', (event: MouseEvent) => {
  const root = rootRef.value
  if (!root) return
  if (event.target instanceof Node && !root.contains(event.target)) close()
})

// 切换完成后确保面板是关的（`change` 里已经关过，这里兜住"选择后 store 回填"的时序）
watch(
  () => langStore.language,
  () => close(),
)
</script>

<template>
  <div ref="rootRef" class="relative shrink-0">
    <!-- 收起态：胶囊按钮，只显示图标 + 2 字符短码 -->
    <button
      type="button"
      class="flex h-28px cursor-pointer items-center gap-4px rounded-14px border border-solid px-9px text-12px transition-colors"
      :class="
        open
          ? 'border-main bg-main text-white'
          : 'border-surface-3 bg-transparent text-ink-2 hover:(border-main text-main)'
      "
      :aria-label="t('language.label')"
      :title="currentLabel"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :disabled="switching"
      @click="toggle"
      @keydown="onKeydown"
    >
      <i class="pi text-12px" :class="switching ? 'pi-spin pi-spinner' : 'pi-globe'" />
      <span class="font-500 leading-none">{{ shortLabel }}</span>
      <i
        class="pi pi-angle-down text-10px transition-transform duration-200"
        :class="open ? 'rotate-180' : ''"
      />
    </button>

    <!-- 展开态：语言列表 -->
    <Transition name="lang-panel">
      <ul
        v-if="open"
        role="listbox"
        class="absolute right-0 top-34px z-999 m-0 w-150px list-none overflow-hidden rounded-8px bg-white p-4px shadow-[0_6px_20px_rgba(0,0,0,0.14)]"
      >
        <li
          v-for="(item, index) in langStore.options"
          :key="item.code"
          role="option"
          :aria-selected="item.code === langStore.language"
          class="flex cursor-pointer items-center justify-between rounded-6px px-10px py-8px text-13px transition-colors"
          :class="[
            item.code === langStore.language ? 'text-main' : 'text-ink',
            activeIndex === index ? 'bg-[#eaf3ff]' : 'hover:bg-surface',
          ]"
          @mouseenter="activeIndex = index"
          @click="change(item.code)"
        >
          <span class="truncate">{{ item.label }}</span>
          <i v-if="item.code === langStore.language" class="pi pi-check shrink-0 text-11px" />
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
/* 面板展开 / 收起：轻微下移 + 淡入 */
.lang-panel-enter-active,
.lang-panel-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}

.lang-panel-enter-from,
.lang-panel-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
