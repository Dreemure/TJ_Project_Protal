<script setup lang="ts">
/**
 * 公用底部组件（迁移自 tj-protal/src/components/Footer.vue）
 */

interface FooterLink {
  title: string
  link: string
}

/** 站内-友情链接 */
const Links: FooterLink[] = [
  { title: '关于我们', link: '/' },
  { title: '管理团队', link: '/' },
  { title: '工作机会', link: '/' },
  { title: '客户服务', link: '/' },
  { title: '帮助文档', link: '/' },
  { title: '如何注册', link: '/' },
  { title: '如何选课', link: '/' },
  { title: '合作机构', link: '/' },
  { title: '合作导师', link: '/' },
]

/**
 * 跳转详情页。
 * 老项目这里就是空实现（所有链接都指向 `/` 且不跳转），
 * 迁移时保持同样的行为，避免出现点了没反应的“假链接”。
 */
const goDetails = (link: string): void => {
  void link
}
</script>

<template>
  <footer
    class="w-full bg-white border-t border-solid border-[#EEEEEE] py-35px text-14px max-md:(py-20px)"
  >
    <div class="container">
      <div class="mb-25px cursor-pointer max-md:(mb-15px flex flex-wrap gap-y-8px)">
        <span
          v-for="item in Links"
          :key="item.title"
          class="mr-30px text-ink-3 transition-colors hover:text-main max-md:(mr-16px text-13px)"
          @click="goDetails(item.link)"
        >
          {{ item.title }}
        </span>
      </div>
      <div class="fx-sb leading-30px text-ink-2 max-md:(flex-col items-start gap-15px)">
        <div>
          <p>天机学堂致力于普及中国最好的教育它与中国一流大学和机构合作提供在线课程</p>
          <p>&#169; 2026年XTCG Inc.保留所有权利 -沪ICP备15025210号</p>
        </div>
        <div>
          <img src="@/assets/logo.png" alt="天机学堂" class="w-144px h-48px object-contain" />
        </div>
      </div>
    </div>
  </footer>
</template>
