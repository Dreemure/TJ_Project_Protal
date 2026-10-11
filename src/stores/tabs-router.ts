import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface TabRoute {
  path: string
  routeIdx: number
  title: string
  name: string
  isHome: boolean
  isAlive?: boolean
}

export const useTabsRouterStore = defineStore('tabsRouter', () => {
  const homeRoute: TabRoute = {
    path: '/dashboard/base',
    routeIdx: 0,
    title: '仪表盘',
    name: 'DashboardBase',
    isHome: true,
    isAlive: true,
  }

  // 不需要做多标签 tabs 页缓存的列表，值为页面对应的 name
  const ignoreCacheRoutes = ref<string[]>([])

  const tabRouterList = ref<TabRoute[]>([{ ...homeRoute }])
  const isRefreshing = ref(false)

  // 重新计算 routeIdx
  const refreshRouteIdx = () => {
    tabRouterList.value.forEach((route, index) => {
      route.routeIdx = index
    })
  }

  // 处理刷新
  const toggleTabRouterAlive = (routeIdx: number) => {
    const route = tabRouterList.value[routeIdx]
    if (!route) return

    isRefreshing.value = !isRefreshing.value
    route.isAlive = !route.isAlive
  }

  // 处理新增
  const appendTabRouterList = (
    newRoute: Omit<TabRoute, 'routeIdx' | 'isAlive'> & {
      routeIdx?: number
      isAlive?: boolean
    },
  ) => {
    const exist = tabRouterList.value.find((route) => route.path === newRoute.path)

    if (exist) {
      refreshRouteIdx()
      return
    }

    const needAlive = !ignoreCacheRoutes.value.includes(newRoute.name)

    tabRouterList.value.push({
      ...newRoute,
      routeIdx: tabRouterList.value.length,
      isAlive: newRoute.isAlive ?? needAlive,
    })

    refreshRouteIdx()
  }

  const findIndexByRoute = (route: TabRoute) => {
    return tabRouterList.value.findIndex((item) => item.path === route.path)
  }

  // 关闭当前
  const subtractCurrentTabRouter = (route: TabRoute) => {
    const index = findIndexByRoute(route)

    // 首页不关闭
    if (index <= 0) return

    tabRouterList.value.splice(index, 1)
    refreshRouteIdx()
  }

  // 处理关闭右侧
  const subtractTabRouterBehind = (route: TabRoute) => {
    const index = findIndexByRoute(route)
    if (index === -1) return

    tabRouterList.value.splice(index + 1)
    refreshRouteIdx()
  }

  // 处理关闭左侧
  const subtractTabRouterAhead = (route: TabRoute) => {
    const index = findIndexByRoute(route)
    if (index <= 0) return

    // noUncheckedIndexedAccess：下标访问可能是 undefined，先收窄再赋值
    const homeTab = tabRouterList.value[0]
    if (!homeTab) return

    tabRouterList.value = [homeTab, ...tabRouterList.value.slice(index)]
    refreshRouteIdx()
  }

  // 处理关闭其他
  const subtractTabRouterOther = (route: TabRoute) => {
    const index = findIndexByRoute(route)
    if (index === -1) return

    const homeTab = tabRouterList.value[0]
    if (!homeTab) return

    if (index === 0) {
      tabRouterList.value = [homeTab]
    } else {
      const activeTab = tabRouterList.value[index]
      if (!activeTab) return
      tabRouterList.value = [homeTab, activeTab]
    }

    refreshRouteIdx()
  }

  // 清空 tabs，这里默认保留首页
  const removeTabRouterList = () => {
    tabRouterList.value = [{ ...homeRoute }]
    refreshRouteIdx()
  }

  const initTabRouterList = (newRoutes: TabRoute[]) => {
    newRoutes?.forEach((route) => appendTabRouterList(route))
    refreshRouteIdx()
  }

  return {
    // state
    tabRouterList,
    ignoreCacheRoutes,
    isRefreshing,

    // actions
    toggleTabRouterAlive,
    appendTabRouterList,
    subtractCurrentTabRouter,
    subtractTabRouterBehind,
    subtractTabRouterAhead,
    subtractTabRouterOther,
    removeTabRouterList,
    initTabRouterList,
  }
})

export function getTabsRouterStore() {
  return useTabsRouterStore()
}
