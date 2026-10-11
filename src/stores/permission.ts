import router, { asyncRouterList } from '@/router'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RouteRecordRaw } from 'vue-router'

interface FilterResult {
  accessedRouters: RouteRecordRaw[]
  removeRoutes: RouteRecordRaw[]
}

// 根据角色过滤路由，返回可访问路由和被移除路由
function filterPermissionsRouters(routes: RouteRecordRaw[], roles: string[]): FilterResult {
  const res: RouteRecordRaw[] = []
  const removeRoutes: RouteRecordRaw[] = []

  routes.forEach((route: RouteRecordRaw) => {
    const children: RouteRecordRaw[] = []

    route.children?.forEach((childRouter: RouteRecordRaw) => {
      const roleCode = childRouter.meta?.roleCode || childRouter.name
      if (roles.indexOf(roleCode as string) !== -1) {
        children.push(childRouter)
      } else {
        removeRoutes.push(childRouter)
      }
    })

    if (children.length > 0) {
      route.children = children
      res.push(route)
    }
  })

  return { accessedRouters: res, removeRoutes }
}

export const usePermissionStore = defineStore('permission', () => {
  const whiteListRouters = ref<string[]>(['/login'])
  const routers = ref<RouteRecordRaw[]>([])
  const removeRoutes = ref<RouteRecordRaw[]>([])

  // 根据角色初始化路由权限
  const initRoutes = async (roles: string[]) => {
    let accessedRouters: RouteRecordRaw[] = []
    let removedRoutes: RouteRecordRaw[] = []

    // special token
    if (roles.includes('all')) {
      accessedRouters = asyncRouterList
    } else {
      const res = filterPermissionsRouters(asyncRouterList, roles)
      accessedRouters = res.accessedRouters
      removedRoutes = res.removeRoutes
    }

    routers.value = accessedRouters
    removeRoutes.value = removedRoutes

    removedRoutes.forEach((item: RouteRecordRaw) => {
      if (item.name && router.hasRoute(item.name)) {
        router.removeRoute(item.name)
      }
    })
  }

  // 恢复被移除的路由
  const restore = async () => {
    removeRoutes.value.forEach((item: RouteRecordRaw) => {
      router.addRoute(item)
    })
  }

  return {
    // state
    whiteListRouters,
    routers,
    removeRoutes,

    // actions
    initRoutes,
    restore,
  }
})

// 在组件外获取 permission store 实例（依赖已全局安装的 pinia）
export function getPermissionStore() {
  return usePermissionStore()
}
