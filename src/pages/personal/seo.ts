/**
 * 个人中心（/personal/*）页面的 SEO 文案集中配置。
 *
 * 这 12 个页面结构高度雷同：如果每页各写一份 SEO 配置，
 * 「页面名 + description + canonical」就会有 12 份重复文案，改一处要改十二处。
 * 所以把它们收敛到这里，页面只做一件事：把对应条目交给 usePageSeo 声明。
 *
 * 约定：
 *   - title 只写页面名，品牌后缀由 usePageSeo 的标题模板统一补全，不要在此重复品牌词；
 *   - path 是站内 canonical 路径，必须与 typed-router.d.ts 中的真实路由完全一致；
 *   - description 沿用各页原有文案（保持中文与原有语气），仅做小幅打磨。
 *
 * 索引策略不在这里声明：个人中心页面统一为受保护页面（indexing: 'protected'），
 * 由各页面显式传入，保证打开任意一个页面文件都能直接看到完整的 SEO 策略。
 */

/** 单个个人中心页面的 SEO 文案 */
export interface PersonalSeoEntry {
  /** 页面名，不带品牌后缀 */
  title: string
  /** meta description */
  description: string
  /** 站内 canonical 路径 */
  path: string
}

/**
 * 「文件名（不含 .vue） → SEO 文案」映射。
 * key 与 src/pages/personal/ 下的 .vue 文件一一对应，便于按文件检索。
 */
export const PERSONAL_SEO = {
  myClass: {
    title: '我的课程',
    description:
      '天机学堂个人中心我的课程，查看最近学习、学习计划与已购Java、前端、Python等IT课程。',
    path: '/personal/myClass',
  },
  myCollect: {
    title: '我的收藏',
    description: '天机学堂个人中心我的收藏，查看你收藏的Java、前端、Python等IT课程。',
    path: '/personal/myCollect',
  },
  myCoupon: {
    title: '我的优惠券',
    description: '天机学堂个人中心我的优惠券，查看未使用、已使用、已过期优惠券，支持优惠券码兑换。',
    path: '/personal/myCoupon',
  },
  myCouponExplain: {
    title: '优惠券使用说明',
    description:
      '天机学堂优惠券使用说明：如何获取优惠券、如何使用优惠券、优惠券面额限制、每人可领取数量等常见问题解答。',
    path: '/personal/myCouponExplain',
  },
  myExam: {
    title: '我的考试',
    description: '天机学堂个人中心我的考试，查看Java、前端、Python等IT课程的考试记录与成绩。',
    path: '/personal/myExam',
  },
  myExamDetails: {
    title: '考试批阅',
    description:
      '天机学堂个人中心考试批阅，查看Java、前端、Python等IT课程的答题详情、得分与答案解析。',
    path: '/personal/myExamDetails',
  },
  myIntegral: {
    title: '我的积分',
    description: '天机学堂个人中心我的积分，查看每日签到打卡、积分获取记录与学霸天梯榜排名。',
    path: '/personal/myIntegral',
  },
  myIntegralRanking: {
    title: '学霸天梯榜',
    description:
      '天机学堂学霸天梯榜，查看本赛季与历史赛季积分排名，与同学一起学习Java、前端、Python等IT课程。',
    path: '/personal/myIntegralRanking',
  },
  myMessage: {
    title: '消息中心',
    description: '天机学堂个人中心消息中心，查看系统通知、问答回复、点赞提醒与课程消息。',
    path: '/personal/myMessage',
  },
  myOrder: {
    title: '我的订单',
    description:
      '天机学堂个人中心我的订单，查看Java、前端、Python等IT课程的订单状态、支付与退款记录。',
    path: '/personal/myOrder',
  },
  myOrderDetails: {
    title: '订单详情',
    description: '天机学堂个人中心订单详情，查看订单进度、课程信息、支付金额与退款申请记录。',
    path: '/personal/myOrderDetails',
  },
  mySet: {
    title: '个人设置',
    description: '天机学堂个人中心个人设置，修改昵称、头像、性别，管理登录密码、绑定手机与邮箱。',
    path: '/personal/mySet',
  },
} as const satisfies Record<string, PersonalSeoEntry>

/** PERSONAL_SEO 的键：即 src/pages/personal/ 下的文件名（不含 .vue） */
export type PersonalSeoKey = keyof typeof PERSONAL_SEO
