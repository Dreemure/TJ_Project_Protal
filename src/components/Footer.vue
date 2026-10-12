<script setup lang="ts">
/**
 * 公用底部组件（迁移自 tj-protal/src/components/Footer.vue）。
 *
 * <p>文案全部走 i18n：友情链接不再写死中文，而是<b>链接地址与显示名分开</b> ——
 * `Links` 只保留 `link`，显示名用 `t('footer.links.xxx')` 按当前语言取。
 * 这样加语言时不用再动这个文件（老项目那种 `title` 里直接写中文的写法，
 * 每加一种语言都得复制一整份数组）。</p>
 *
 * <p><b>为什么键名用 `about` 而不是 `关于我们`</b>：key 是稳定标识，文案会改、key 不该改。
 * 用中文当 key 的话，改一次文案就等于换了一次 key，翻译记忆库（TM）会全部失配。</p>
 */

import { computed } from 'vue'

import { useI18n } from '@/locales'

const { t } = useI18n()

/** 站内-友情链接：只登记地址与对应的 i18n 键，显示名交给 t() */
const Links = computed<{ key: string; link: string }[]>(() => [
  { key: 'about', link: '/' },
  { key: 'team', link: '/' },
  { key: 'jobs', link: '/' },
  { key: 'service', link: '/' },
  { key: 'docs', link: '/' },
  { key: 'howToRegister', link: '/' },
  { key: 'howToChooseCourse', link: '/' },
  { key: 'partners', link: '/' },
  { key: 'mentors', link: '/' },
])

/**
 * 版权年份取**当前年**而不是写死。
 *
 * <p>老项目写的是 `2026年`，一年后就成了"过期的版权声明" ——
 * 这类硬编码日期是最常见的时间炸弹。</p>
 */
const currentYear = new Date().getFullYear()

/**
 * 跳转详情页。老项目这里就是空实现（所有链接都指向 `/` 且不跳转），
 * 迁移时保持同样的行为，避免出现点了没反应的"假链接"。
 */
const goDetails = (link: string): void => {
  void link
}
</script>

<template>
  <footer
    class="w-full border-t border-solid border-[#EEEEEE] bg-white py-35px text-14px max-md:py-20px"
  >
    <div class="container">
      <div class="mb-25px cursor-pointer max-md:(mb-15px flex flex-wrap gap-y-8px)">
        <span
          v-for="item in Links"
          :key="item.key"
          class="mr-30px text-ink-3 transition-colors hover:text-main max-md:(mr-16px text-13px)"
          @click="goDetails(item.link)"
        >
          {{ t(`footer.links.${item.key}`) }}
        </span>
      </div>
      <div class="fx-sb leading-30px text-ink-2 max-md:(flex-col items-start gap-15px)">
        <div>
          <p>{{ t('footer.slogan') }}</p>
          <p>{{ t('footer.copyright', { year: currentYear }) }}</p>
        </div>
        <div>
          <img src="@/assets/logo.png" alt="天机学堂" class="h-48px w-144px object-contain" />
        </div>
      </div>
    </div>
  </footer>
</template>
