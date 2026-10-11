/**
 * 旧版 vue-router 2 路由 meta 归档。
 *
 * 根目录的 `base.js` / `components.js` / `others.js` 是 Vue Router 2 时代的
 * 集中式路由声明，项目迁移到 `unplugin-vue-router` 文件式路由后已不再生效
 * （当前真实路由表见 `typed-router.d.ts`）。
 *
 * 本文件把三个旧文件里的**元数据**（标题、层级、侧边栏分组、图标）原样保留为
 * 带类型的数据，作为迁移参考。这样：
 *   1. 旧配置可以安全删除，不再有游离在 `src` 之外、无从校验的 js 文件；
 *   2. 后续要做侧边栏/菜单时，`icon` / `active` / `current` / `hidden`
 *      这些信息仍然可查，不会随删除而丢失。
 *
 * 注意：`others.js` 在旧配置里整体是注释掉的，没有任何生效路由，故此处不含其内容。
 */

/** 旧版路由 meta 的字段含义 */
export interface LegacyRouteMeta {
  /** 侧边栏/标签页显示的名称 */
  title: string
  /** 侧边栏高亮项：指向所属的一级菜单 name */
  active?: string
  /** 详情页在标签栏里显示的次级名称 */
  current?: string
  /** 是否在侧边栏隐藏 */
  hidden?: boolean
  /** 图标字体编码，如 `&#xe611;` */
  icon?: string
}

/** 旧版路由节点 */
export interface LegacyRoute {
  path: string
  name: string
  meta: LegacyRouteMeta
  children?: LegacyRoute[]
}

/** `base.js`：主站业务路由 */
export const LEGACY_BASE_ROUTES: LegacyRoute[] = [
  {
    path: '/main',
    name: 'main',
    meta: { title: '首页' },
    children: [
      { path: 'index', name: 'index', meta: { title: '首页' } },
      { path: 'coupon', name: 'coupon', meta: { title: '首页' } },
    ],
  },
  {
    path: '/search',
    name: 'search',
    meta: { title: '课程搜索' },
    children: [{ path: 'index', name: 'search', meta: { title: '课程搜索' } }],
  },
  {
    path: '/askDetails',
    name: 'askDetails',
    meta: { title: '问题回复详情' },
    children: [
      {
        path: 'index',
        name: 'askDetails',
        meta: { title: '问题回复详情' },
      },
    ],
  },
  {
    path: '/details',
    name: 'details',
    meta: { title: '问题详情' },
    children: [{ path: 'index', name: 'details', meta: { title: '问题详情' } }],
  },
  {
    path: '/learning',
    name: 'learning',
    meta: { title: '学习' },
    children: [{ path: 'index', name: 'learning', meta: { title: '学习' } }],
  },
  {
    path: '/pay',
    name: 'pay',
    meta: { title: '购买' },
    children: [
      {
        path: 'settlement',
        name: 'settlement',
        meta: { title: '结算页' },
      },
      { path: 'carts', name: 'carts', meta: { title: '购物车' } },
      { path: 'payment', name: 'payment', meta: { title: '支付页面' } },
      { path: 'success', name: 'success', meta: { title: '支付页面' } },
    ],
  },
  {
    path: '/personal',
    name: 'personal',
    meta: { title: '个人中心' },
    children: [
      {
        path: 'main',
        name: 'personalMain',
        meta: { title: '个人中心首页' },
        children: [
          {
            path: 'myClass',
            name: 'myClass',
            meta: { title: '我的课程', active: 'myClass', icon: '&#xe611;' },
          },
          {
            path: 'myExam',
            name: 'myExam',
            meta: { title: '我的考试', active: 'myExam', icon: '&#xe615;' },
          },
          {
            path: 'myExamDetails',
            name: 'myExamDetails',
            meta: {
              title: '我的考试',
              current: '考试详情',
              active: 'myExam',
              hidden: true,
              icon: '&#xe615;',
            },
          },
          {
            path: 'myOrder',
            name: 'myOrder',
            meta: { title: '我的订单', active: 'myOrder', icon: '&#xe60b;' },
          },
          {
            path: 'myOrderDetails',
            name: 'myOrderDetails',
            meta: {
              title: '我的订单',
              current: '订单详情',
              active: 'myOrder',
              hidden: true,
              icon: '&#xe60b;',
            },
          },
          {
            path: 'myCoupon',
            name: 'myCoupon',
            meta: {
              title: '我的优惠券',
              active: 'myCoupon',
              icon: '&#xe616;',
            },
          },
          {
            path: 'myCouponExplain',
            name: 'myCouponExplain',
            meta: {
              title: '我的优惠券',
              current: '优惠券说明',
              active: 'myCoupon',
              hidden: true,
              icon: '&#xe616;',
            },
          },
          {
            path: 'myMessage',
            name: 'myMessage',
            meta: {
              title: '我的消息',
              active: 'myMessage',
              hidden: true,
              icon: '&#xe612;',
            },
          },
          {
            path: 'myIntegral',
            name: 'myIntegral',
            meta: {
              title: '我的积分',
              active: 'myIntegral',
              icon: '&#xe610;',
            },
          },
          {
            path: 'myIntegralRanking',
            name: 'myIntegralRanking',
            meta: {
              title: '我的积分',
              current: '优惠券说明',
              active: 'myIntegral',
              hidden: true,
              icon: '&#xe610;',
            },
          },
          {
            path: 'myCollect',
            name: 'myCollect',
            meta: {
              title: '我的收藏',
              active: 'myCollect',
              hidden: true,
              icon: '&#xe613;',
            },
          },
          {
            path: 'mySet',
            name: 'mySet',
            meta: { title: '个人设置', active: 'mySet', icon: '&#xe617;' },
          },
        ],
      },
    ],
  },
]

/** `components.js`：问答与结果页路由 */
export const LEGACY_COMPONENT_ROUTES: LegacyRoute[] = [
  {
    path: '/ask',
    name: 'ask',
    meta: { title: '发布、编辑问答' },
    children: [{ path: 'index', name: 'ask', meta: { title: '发布问题' } }],
  },
  {
    path: '/result',
    name: 'result',
    meta: { title: '结果页', icon: 'check-circle' },
    children: [
      {
        path: 'success',
        name: 'ResultSuccess',
        meta: { title: '成功页' },
      },
      {
        path: '404',
        name: 'Result404',
        meta: { title: '访问页面不存在页' },
      },
    ],
  },
]

/**
 * 旧路径 → 当前文件式路由路径的迁移映射。
 *
 * 旧配置用的地址与现在 `src/pages` 生成的地址并不一致，
 * 这里记录对照关系，便于日后配重定向或排查历史链接。
 * `null` 表示当前没有对应页面。
 */
export const LEGACY_PATH_REDIRECTS: Record<string, string | null> = {
  '/main/index': '/main',
  '/search/index': '/classSearch',
  '/askDetails/index': '/ask/askDetails',
  '/details/index': '/classDetails',
  '/learning/index': '/learning',
  '/pay/carts': '/pay/carts',
  '/pay/settlement': '/pay/settlement',
  '/pay/payment': '/pay/payment',
  '/pay/success': '/pay/success',
  '/personal/main': '/personal',
  '/personal/main/myClass': '/personal/myClass',
  '/personal/main/myExam': '/personal/myExam',
  '/personal/main/myExamDetails': '/personal/myExamDetails',
  '/personal/main/myOrder': '/personal/myOrder',
  '/personal/main/myOrderDetails': '/personal/myOrderDetails',
  '/personal/main/myCoupon': '/personal/myCoupon',
  '/personal/main/myCouponExplain': '/personal/myCouponExplain',
  '/personal/main/myMessage': '/personal/myMessage',
  '/personal/main/myIntegral': '/personal/myIntegral',
  '/personal/main/myIntegralRanking': '/personal/myIntegralRanking',
  '/personal/main/myCollect': '/personal/myCollect',
  '/personal/main/mySet': '/personal/mySet',
  '/ask/index': '/ask',
  '/result/success': '/result/success',
  '/result/404': '/result/404',
}

/** 旧配置里出现过的全部路径，便于测试与审计 */
export function collectLegacyPaths(
  routes: LegacyRoute[] = [...LEGACY_BASE_ROUTES, ...LEGACY_COMPONENT_ROUTES],
  parent = '',
): string[] {
  return routes.flatMap((route) => {
    const full = `${parent}/${route.path}`.replace(/\/+/g, '/')
    return [full, ...(route.children ? collectLegacyPaths(route.children, full) : [])]
  })
}
