/**
 * 多语言消息的**结构契约**。
 *
 * <p>为什么不是「每份语言文件各写各的、用 `typeof zhCN` 推导类型」：
 * 那种写法看起来省事，但只要有人改中文文案、或给中文加一个键，其它语言就会**静默缺翻译** ——
 * 运行到那一页才发现显示的是中文（或 key 本身）。</p>
 *
 * <p>这里的做法是：先定义本接口（唯一事实来源），各语言文件都用
 * <b>`satisfies MessageSchema`</b> 约束。于是：</p>
 * <ul>
 *   <li><b>漏翻一个键</b> → 该语言文件编译报错（少属性）；</li>
 *   <li><b>多写一个键</b> → 也报错（多余属性），避免留下已废弃的僵尸文案；</li>
 *   <li><b>值的类型写错</b>（比如把插值写成了字符串拼接）→ 报错。</li>
 * </ul>
 *
 * <p><b>插值约定</b>：带占位符的文案统一写成 vue-i18n 的具名插值形式 `{count}`，
 * 并在键名上用注释标出需要哪些参数。不要把数字硬拼进文案 ——
 * 不同语言的语序不同（中文 `3 门课程` vs 英文 `3 courses` vs 日文 `3 コース`），
 * 拼接是没法本地化的。</p>
 *
 * <p><b>命名约定</b>：顶层按「UI 区域」分组（`common` / `header` / `footer` …），
 * 不是按页面分组。同一个词在不同页面应当复用 `common` 里的键，
 * 否则改一次文案要改十几处 —— 这是翻译最容易腐化的地方。</p>
 */

/** 通用按钮、状态与反馈文案（跨页面复用，优先用这里的键） */
export interface CommonMessages {
  /** 确定 */
  confirm: string
  /** 取消 */
  cancel: string
  /** 提交 */
  submit: string
  /** 搜索 */
  search: string
  /** 加载中… */
  loading: string
  /** 暂无数据 */
  empty: string
  /** 重试 */
  retry: string
  /** 返回 */
  back: string
  /** 更多 */
  more: string
  /** 全部 */
  all: string
  /** 关闭 */
  close: string
  /** 删除 */
  delete: string
  /** 保存 */
  save: string
  /** 轻提示（toast）的默认标题，各页面的「提示」 */
  tip: string
  /** 操作成功的轻提示标题 */
  success: string
  /** 暂无课程分类（首页 / 课程列表页侧栏的空状态） */
  emptyCategory: string
}

/** 语言切换器自身的文案 */
export interface LanguageMessages {
  /** 无障碍标签 / 悬浮提示，例如「切换语言」 */
  label: string
  /** 简体中文的**自称**（语言名一律用它自己的语言写，不翻译） */
  zhCN: string
  /** English 的自称（同上，不写成「英语」） */
  enUS: string
  /** 切换成功提示，参数：{language} */
  switched: string
}

/** 顶部导航 */
export interface HeaderMessages {
  /** 购物车 */
  cart: string
  /** 学习中心 */
  learningCenter: string
  /** 搜索框占位符 */
  searchPlaceholder: string
  /** 关键词为空时的提示（老项目写死了「请输入搜索关键词！」，这里纳入 i18n） */
  searchRequired: string
  /** 登录 */
  login: string
  /** 注册 */
  register: string
  /** 退出登录 */
  logout: string
  /** 登录 / 注册（移动端合并入口） */
  loginOrRegister: string
  /** 学习中心悬浮层里的课程数单位，参数：{count} */
  courseCount: string
  /** 正在学习 */
  studying: string
  /** 继续学习 */
  continueLearning: string
  /** 打开菜单（移动端汉堡按钮的无障碍标签） */
  openMenu: string
}

/** 底部 */
export interface FooterMessages {
  /** 品牌一句话介绍 */
  slogan: string
  /** 版权声明，参数：{year} */
  copyright: string
  /** 友情链接标题（与 oldLinks 一一对应，顺序必须一致） */
  links: {
    about: string
    team: string
    jobs: string
    service: string
    docs: string
    howToRegister: string
    howToChooseCourse: string
    partners: string
    mentors: string
  }
}

/** 首页（`src/pages/main/**`，含优惠券页与它的三个区块组件） */
export interface MainMessages {
  /** 区块标题不传时的兜底占位（调用方都会传 title，这里只是不留空白） */
  moduleTitle: string
  /** 新课推荐（区块标题） */
  newCourse: string
  /** 精品好课（区块标题） */
  bestCourse: string
  /** 精品新课（区块标题） */
  newBestCourse: string
  /** 优惠券（右下角悬浮入口的 title / alt，同时是优惠券页的面包屑名称） */
  coupon: string
  /** 回到顶部按钮的 title / alt */
  backToTop: string
  /** 设置学习兴趣（弹窗标题） */
  interestDialogTitle: string
  /** 兴趣弹窗副标题 */
  interestDialogSubtitle: string
  /** 下次再选（兴趣弹窗的次要按钮） */
  chooseLater: string
  /** 暂无可选兴趣（兴趣弹窗的空状态） */
  emptyInterest: string
  /** 该兴趣分类下无课程（首页兴趣模块的空状态） */
  emptyInterestCourse: string
  /** 修改兴趣 */
  editInterest: string
  /** 讲师标签，含中文全角冒号（后面紧跟讲师名） */
  teacherLabel: string
  /** 立即报名 */
  enrollNow: string
  /** 课程节数，参数：{count} */
  sectionCount: string
  /** 正在学习的人数，参数：{count} */
  learningCount: string
  /** 兴趣数量上限确认框的标题，含冒号 */
  interestLimitHeader: string
  /** 兴趣数量上限提示，参数：{count} */
  interestLimitMessage: string
  /** 知道了（确认框的确认按钮） */
  gotIt: string
  /** 没选兴趣就点保存时的提示 */
  interestRequired: string
  /** 兴趣保存成功 */
  interestSaved: string
  /** 暂无可领取的优惠券（优惠券页的空状态） */
  emptyCoupon: string
  /**
   * 折扣券面额区的单位后缀（如「8.5折」）。
   *
   * <p>数字是独立样式的元素（`<em>` 大字号），所以单位只能单独成键、不能整句插值；
   * 中文环境写「折」，英文没有对应标度 —— 见各语言文件里的说明。</p>
   */
  discountUnit: string
  /** 有效期的固定天数，参数：{count} */
  termDays: string
  /** 没有固定天数也没有到期时间时的兜底文案 */
  longTermValid: string
  /** 适用平台标签，含冒号 */
  applicablePlatform: string
  /** 指定课程（优惠券适用范围） */
  specifiedCourse: string
  /** 全部课程（优惠券适用范围） */
  allCourses: string
  /** 有效日期标签，含冒号 */
  validDate: string
  /** 去使用（已领取的券） */
  useNow: string
  /** 立即领取（可领取的券） */
  receiveNow: string
  /** 已领完（不可领取的券） */
  soldOut: string
  /** 优惠券领取成功 */
  couponReceived: string
}

/** 课程列表页（`src/pages/classList/**`） */
export interface ClassListMessages {
  /** 区块标题不传时的兜底占位（调用方都会传 title，这里只是不留空白） */
  moduleTitle: string
  /** 直播公开课（区块标题） */
  liveOpenClass: string
  /** 新课推荐（区块标题） */
  newCourse: string
  /** 精品好课（区块标题） */
  bestCourse: string
  /** 全部课程区块的标题（无限加载列表） */
  allCourses: string
  /** 分类筛选行标题 */
  categoryFilter: string
  /** 排序行标题 */
  sortBy: string
  /** 统计文案：共找到 {count} 门课程 */
  totalCount: string
  /** 空状态：该分类下暂无课程 */
  emptyCourse: string
}

/**
 * 无限加载列表的通用文案（`@/components/InfiniteList.vue`）。
 *
 * 放在顶层而不是塞进某个页面：组件是跨页面复用的，
 * 文案跟着组件走才能保证任何页面接进来都有一致的"到底 / 失败"提示。
 */
export interface ListMessages {
  /** 追加加载中 */
  loadingMore: string
  /** 没有更多了 */
  noMore: string
  /** 加载失败（后端没给 msg 时的兜底） */
  loadFailed: string
  /** 重新加载（失败后的重试按钮） */
  reload: string
}

/**
 * 顶部横幅轮播（`src/pages/main/components/DiffSwiper.vue`）。
 *
 * 独立于页面文案：首页与课程列表页共用同一个组件，只有自动播放间隔不同。
 */
export interface BannerMessages {
  /** 横幅的无障碍名称（role="group" 的 aria-label） */
  label: string
  /** 上一张按钮的无障碍名称（左右切换按钮只有图标，必须给可读名称） */
  prev: string
  /** 下一张按钮的无障碍名称 */
  next: string
}

/** 登录 / 注册页（`src/pages/login/**`） */
export interface LoginMessages {
  /** 账号登录（登录方式切换） */
  passLogin: string
  /** 短信登录（登录方式切换） */
  phoneLogin: string
  /** 注册标题（中文按字间距排版写成「注 册」） */
  registerTitle: string
  /** 用户名或手机号输入框占位符 */
  usernamePlaceholder: string
  /** 手机号输入框占位符 */
  phonePlaceholder: string
  /** 密码输入框占位符；注册页的「必填」校验也用同一句（中文原文相同） */
  passwordPlaceholder: string
  /** 验证码输入框占位符（短信登录） */
  codePlaceholder: string
  /** 短信验证码输入框占位符（注册） */
  smsCodePlaceholder: string
  /** 发送验证码 */
  sendCode: string
  /** 7天免登录（勾选项） */
  rememberMe: string
  /** 找回密码 */
  forgotPassword: string
  /** 登录按钮（中文按字间距排版写成「登 录」） */
  loginButton: string
  /** 登录请求进行中 */
  loggingIn: string
  /** 去注册（登录表单下方的入口） */
  goRegister: string
  /** 注册按钮 */
  registerButton: string
  /** 注册请求进行中 */
  registering: string
  /** 去登录（注册表单下方的入口） */
  goLogin: string
  /** 用户名或手机号格式不对 */
  usernameInvalid: string
  /** 密码格式不对（账号登录） */
  passwordInvalid: string
  /** 手机号格式不对 */
  phoneInvalid: string
  /** 验证码格式不对（短信登录） */
  codeInvalid: string
  /** 短信验证码必填（注册） */
  smsCodeRequired: string
  /** 登录失败（提示标题） */
  loginFailed: string
  /** 注册失败（提示标题） */
  registerFailed: string
  /** 表单校验没通过时的提示 */
  loginRetry: string
  /** 用户名或密码错误的兜底提示（接口没给 msg 时用） */
  wrongCredentials: string
  /** 手机号或验证码错误的兜底提示（接口没给 msg 时用） */
  wrongPhoneOrCode: string
  /** 登录接口返回的 token 为空时的提示 */
  tokenError: string
  /** 验证码发送成功 */
  codeSent: string
  /** 注册失败的兜底提示（接口没给 msg 时用） */
  registerError: string
  /** 注册成功，请登录 */
  registerSuccess: string
}

/**
 * 搜索（`src/components/HeaderSearch.vue` 的复合下拉，以及搜索页的关键词区）。
 *
 * <p>注意与 `header.searchPlaceholder` 的分工：占位符属于「顶部导航」，
 * 这里放的是下拉面板自身的文案。</p>
 *
 * <p><b>徽标文案分长短两套</b>（`badgeHotShort` / `badgeHot`）：
 * 短文案（中文 1 个字）印在徽标里，长文案放 `title` 做完整解释。
 * 拆成两个键而不是在模板里截字符串 —— 不同语言没法靠截断得到合适的长度。</p>
 */
export interface SearchMessages {
  /** 搜索历史分组标题 */
  history: string
  /** 清空搜索历史 */
  clearHistory: string
  /** 历史折叠时的"更多" */
  more: string
  /** 历史展开时的"收起" */
  collapse: string
  /** 热门搜索分组标题 */
  trending: string
  /** 面板里既没有历史也没有热搜时的提示（正常情况下很少出现） */
  emptyTip: string
  /** 清空输入框的无障碍标签 */
  clearInput: string
  /** 「热」徽标的完整说明（放 title） */
  badgeHot: string
  /** 「热」徽标的短文案（印在徽标里，中文 1 个字） */
  badgeHotShort: string
  /** 「新」徽标的完整说明（放 title） */
  badgeNew: string
  /** 「新」徽标的短文案 */
  badgeNewShort: string
}

/** 全部消息的根结构 */
export interface MessageSchema {
  common: CommonMessages
  language: LanguageMessages
  header: HeaderMessages
  footer: FooterMessages
  main: MainMessages
  classList: ClassListMessages
  login: LoginMessages
  search: SearchMessages
  list: ListMessages
  banner: BannerMessages
}
