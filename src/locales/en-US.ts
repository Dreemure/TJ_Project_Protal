import type { MessageSchema } from './messages'

/**
 * English messages.
 *
 * <p>与 `zh-CN.ts` 一样用 `satisfies MessageSchema`：**漏翻或翻错结构都会编译报错**，
 * 不会等到运行时才发现某个键显示成了中文（或直接显示成 key）。</p>
 *
 * <p>翻译上的几条约定（都不只是"字面直译"）：</p>
 * <ul>
 *   <li><b>语言名不翻译</b>：`zhCN` 写 `简体中文`、`enUS` 写 `English` ——
 *       语言列表里每一项都用它**自己的**语言书写，这样不懂当前界面语言的人也能认出母语选项；</li>
 *   <li><b>插值顺序可变</b>：`{count} 门课程` → `{count} courses`，
 *       语序由各语言自己决定，所以文案里不拼字符串；</li>
 *   <li><b>长度敏感的位置要更短</b>：导航栏（`header.*`）的英文普遍比中文长，
 *       已按"占位宽度"取舍（如 `学习中心` → `My Learning` 而不是 `Learning Center`）。</li>
 * </ul>
 */
export default {
  common: {
    confirm: 'OK',
    cancel: 'Cancel',
    submit: 'Submit',
    search: 'Search',
    loading: 'Loading…',
    empty: 'No data',
    retry: 'Retry',
    back: 'Back',
    more: 'More',
    all: 'All',
    close: 'Close',
    delete: 'Delete',
    save: 'Save',
    tip: 'Notice',
    success: 'Success',
    emptyCategory: 'No course categories',
  },
  language: {
    label: 'Switch language',
    zhCN: '简体中文',
    enUS: 'English',
    switched: 'Switched to {language}',
  },
  header: {
    cart: 'Cart',
    learningCenter: 'My Learning',
    searchPlaceholder: 'Search courses',
    searchRequired: 'Please enter a keyword.',
    login: 'Sign in',
    register: 'Sign up',
    logout: 'Sign out',
    loginOrRegister: 'Sign in / Sign up',
    courseCount: '{count} courses',
    studying: 'Now learning:',
    continueLearning: 'Continue',
    openMenu: 'Open menu',
  },
  footer: {
    slogan:
      'Tianji Academy is committed to making the best education accessible, offering online courses with leading universities and institutions in China.',
    copyright: '© {year} XTCG Inc. All rights reserved. - Shanghai ICP No. 15025210',
    links: {
      about: 'About Us',
      team: 'Management Team',
      jobs: 'Careers',
      service: 'Customer Service',
      docs: 'Documentation',
      howToRegister: 'How to Register',
      howToChooseCourse: 'How to Choose a Course',
      partners: 'Partner Institutions',
      mentors: 'Partner Mentors',
    },
  },
  main: {
    moduleTitle: 'Section title',
    newCourse: 'New Courses',
    bestCourse: 'Featured Courses',
    newBestCourse: 'Featured New Courses',
    coupon: 'Coupons',
    backToTop: 'Back to top',
    interestDialogTitle: 'Set Your Learning Interests',
    interestDialogSubtitle: 'Build a learning space that fits you',
    chooseLater: 'Not now',
    emptyInterest: 'No interests to choose from yet',
    emptyInterestCourse: 'No courses in this interest yet',
    editInterest: 'Edit interests',
    teacherLabel: 'Instructor:',
    enrollNow: 'Enroll now',
    // 「共12节」→「12 lessons」：语序由英文自己决定
    sectionCount: '{count} lessons',
    learningCount: '{count} people learning',
    interestLimitHeader: 'Notice:',
    interestLimitMessage: 'You can pick up to {count} interests',
    gotIt: 'Got it',
    interestRequired: 'Pick at least one interest before saving.',
    interestSaved: 'Interests saved!',
    emptyCoupon: 'No coupons available to claim',
    // 「折」是中国电商的折扣标度（8.5 折 = 原价的 85%，即 15% off）。
    // 英文没有一一对应的单位，而这里的数字是独立样式的元素（`<em>` 大字号），
    // 换算成「15% off」得改数字本身的算法 —— 所以英文沿用「折」这个标度符号，
    // 不写成会误导读者的 “8.5% off”。将来若要改，键已经留好了。
    discountUnit: '折',
    termDays: '{count} days',
    longTermValid: 'No expiry',
    applicablePlatform: 'Applies to:',
    specifiedCourse: 'Selected courses',
    allCourses: 'All courses',
    validDate: 'Valid:',
    useNow: 'Use now',
    receiveNow: 'Claim now',
    soldOut: 'All claimed',
    couponReceived: 'Coupon claimed!',
  },
  classList: {
    moduleTitle: 'Section title',
    liveOpenClass: 'Live Open Classes',
    newCourse: 'New Courses',
    bestCourse: 'Featured Courses',
    allCourses: 'All Courses',
    categoryFilter: 'Category',
    sortBy: 'Sort by',
    totalCount: '{count} courses found',
    emptyCourse: 'No courses in this category yet',
  },
  list: {
    loadingMore: 'Loading more…',
    noMore: 'No more results',
    loadFailed: 'Failed to load. Please try again.',
    reload: 'Reload',
  },
  banner: {
    label: 'Featured courses banner',
    prev: 'Previous slide',
    next: 'Next slide',
  },
  login: {
    passLogin: 'Password',
    phoneLogin: 'SMS',
    registerTitle: 'Sign up',
    usernamePlaceholder: 'Username or phone number',
    phonePlaceholder: 'Phone number',
    passwordPlaceholder: 'Password',
    codePlaceholder: 'Verification code',
    smsCodePlaceholder: 'Confirm the SMS code',
    sendCode: 'Send code',
    rememberMe: 'Keep me signed in for 7 days',
    forgotPassword: 'Forgot password',
    loginButton: 'Sign in',
    loggingIn: 'Signing in…',
    goRegister: 'Create an account',
    registerButton: 'Sign up',
    registering: 'Signing up…',
    goLogin: 'Back to sign in',
    usernameInvalid: 'Enter a valid username or phone number',
    passwordInvalid: 'Enter a valid password',
    phoneInvalid: 'Enter a valid phone number',
    codeInvalid: 'Enter a valid verification code',
    smsCodeRequired: 'Enter the SMS code',
    loginFailed: 'Sign-in failed',
    registerFailed: 'Registration failed',
    loginRetry: 'Something went wrong. Please try again.',
    wrongCredentials: 'Incorrect username or password',
    wrongPhoneOrCode: 'Incorrect phone number or code',
    tokenError: 'Unexpected sign-in response. Please try again later.',
    codeSent: 'Verification code sent',
    registerError: 'Registration failed. Please try again later.',
    registerSuccess: 'Account created! Please sign in.',
  },
  search: {
    history: 'Recent searches',
    clearHistory: 'Clear',
    more: 'More',
    collapse: 'Less',
    trending: 'Trending',
    emptyTip: 'Type a keyword to search',
    clearInput: 'Clear input',
    badgeHot: 'Popular — many recent enrollments',
    badgeHotShort: 'HOT',
    badgeNew: 'Recently published',
    badgeNewShort: 'NEW',
  },
} satisfies MessageSchema
