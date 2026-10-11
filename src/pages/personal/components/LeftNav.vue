<script setup lang="ts">
/**
 * 个人中心左侧导航（迁移自 tj-protal/src/pages/personal/components/LeftNav.vue）。
 *
 * 老项目从路由表的 children 里读 `meta.title` / `meta.icon` 生成导航；
 * 本项目是文件式路由、路由表没有 meta，所以这里显式声明导航表，
 * 图标沿用老项目 iconfont 的同一批字形（&#xe611; 等，见 src/assets/iconfont/iconfont.css）。
 *
 * 窄屏（md 以下）由左侧竖栏改为顶部横向滚动条。
 *
 * 退出登录直接调用接口（接口失败也要清掉本地登录态，否则用户会「退不出去」）。
 */
import { useRoute, useRouter } from 'vue-router'

import { userLogout } from '@/api/user'
import { useUserStore } from '@/stores/user'

interface NavItem {
  path: string
  title: string
  /** iconfont 类名（等价于老项目 meta.icon 里的字形码） */
  icon: string
}

/**
 * 导航项顺序与老项目一致；老项目里「我的收藏」「消息中心」是 hidden（只能从别处进），
 * 本次迁移按需求把它们放进导航。
 */
const NAV_ITEMS: NavItem[] = [
  { path: '/personal/myClass', title: '我的课程', icon: 'zhy-a-icon_kecheng2x' },
  { path: '/personal/myExam', title: '我的考试', icon: 'zhy-a-icon_kaoshi2x' },
  { path: '/personal/myOrder', title: '我的订单', icon: 'zhy-a-icon_dingdan2x' },
  { path: '/personal/myCoupon', title: '我的优惠券', icon: 'zhy-a-icon_youhuiquan2x' },
  { path: '/personal/myIntegral', title: '我的积分', icon: 'zhy-a-icon_jifen2x' },
  { path: '/personal/myCollect', title: '我的收藏', icon: 'zhy-a-icon_shoucang2x' },
  { path: '/personal/myMessage', title: '消息中心', icon: 'zhy-a-icon_xiaoxi2x' },
  { path: '/personal/mySet', title: '个人设置', icon: 'zhy-a-icon_shezhi2x' },
]

const route = useRoute()
const router = useRouter()
const store = useUserStore()

/**
 * 选中态：用前缀匹配，这样详情页也能高亮它所属的栏目
 * （`/personal/myOrderDetails` → 我的订单、`/personal/myExamDetails` → 我的考试）。
 */
const isActive = (path: string): boolean => route.path.startsWith(path)

/** 退出登录：接口失败也要清掉本地登录态，否则用户会「退不出去」 */
const logout = async (): Promise<void> => {
  try {
    await userLogout()
  } catch {
    // 拦截器已统一提示，这里继续走本地登出
  }
  store.logout()
  router.push('/main')
}
</script>

<template>
  <nav
    class="w-190px shrink-0 self-start overflow-hidden rounded-8px bg-white max-md:(flex w-full flex-row overflow-x-auto)"
  >
    <RouterLink
      v-for="item in NAV_ITEMS"
      :key="item.path"
      :to="item.path"
      class="flex items-center justify-between border-b border-solid border-ink-5 py-13px pl-20px pr-15px ft-14 leading-32px max-md:(w-auto shrink-0 border-b-0 border-r)"
      :class="isActive(item.path) ? 'text-main' : 'ft-cl-1 hover:text-main'"
    >
      {{ item.title }}
      <i class="iconfont text-30px" :class="item.icon" />
    </RouterLink>

    <button
      type="button"
      class="flex w-full cursor-pointer items-center justify-between border-none bg-transparent py-13px pl-20px pr-15px ft-14 leading-32px ft-cl-1 hover:text-main max-md:(w-auto shrink-0 border-r border-solid border-ink-5)"
      @click="logout"
    >
      退出
      <i class="iconfont zhy-a-icon_tuichu2x text-30px" />
    </button>
  </nav>
</template>
