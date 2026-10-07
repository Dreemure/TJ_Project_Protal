<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'

import type { CourseDetail, Teacher, ChapterItem } from '@/types/courseDetail'

const route = useRoute()
const detailsId = (route.query.detailsId || route.params.id) as string

const baseDetailsData = ref<CourseDetail | Record<string, never>>({})
const baseClassTeacher = ref<Teacher | Record<string, never>>({})
const classListData = ref<ChapterItem[]>([])
const classListData = ref([])

// useHead 接收一个函数，函数内部可以访问响应式数据
// 数据变化时，函数会重新执行，head 自动更新
useHead(() => {

    // 取出课程详情数据（ref，所以要用 .value）
  const data = baseDetailsData.value

  // ============================================================
  // 【关键点】为什么一开始要 noindex, follow？
  // ------------------------------------------------------------
  // useHead 的回调可能先执行一次（数据还没到）。
  // 如果此时直接 index, follow，爬虫可能抓到一个空页面并索引，
  // 产生低质收录，反而拖累整站。
  // 所以数据没来时先 noindex 占位，等数据到了再改成 index。
  //
  // 注意：noindex 是“不索引”，follow 是“页面上的链接仍然可以跟踪”，
  // 两者不冲突。
  // ============================================================
  if (!data?.name) {
    return {
      // 先给一个通用标题，避免出现“undefined”
      title: '课程详情 - 天机学堂 | 黑马程序员旗下IT职业教育',
      // noindex：不要索引；follow：页面上的链接还是可以跟踪
      meta: [{ name: 'robots', content: 'noindex, follow' }],
    }
  }

  // ===== 1. 准备基础变量 =====

  // 课程名称，后面标题、结构化数据都要用
  const name = data.name

  // 课程描述：优先取 description，没有就取 introduction
  // 然后：去掉 HTML 标签（replace /<[^>]+>/g）
  //      把连续空白换成一个空格（replace /\s+/g）
  //      去掉首尾空格（trim）
  // 这是为了让 description 是纯文本，符合 meta 的规范
  const rawDesc = (data.description || data.introduction || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  // 最终用于 meta description 的文本：
  // 如果 rawDesc 有内容，截取前 140 个字符（搜索引擎一般显示 120~160）
  // 如果没有，就用模板拼一段兜底描述
  const desc = rawDesc
    ? rawDesc.slice(0, 140)
    : `天机学堂《${name}》课程，共${data.cataTotalNum || 0}节，${data.validDuration > 99 ? '永久有效' : `${data.validDuration}个月有效期`}，黑马程序员名师授课，实战驱动，助力高薪就业。`

  // 当前页面的规范 URL（记得把“你的域名”换成真实域名）
  // 后面 canonical、og:url、结构化数据里的 url 都用它
  const url = `https://你的域名/course/${detailsId}`

  // 封面图，没有就用默认图兜底
  // 结构化数据、og:image 都需要绝对 URL
  const cover = data.coverUrl || 'https://你的域名/default-course.jpg'

  // ============================================================
  // 【关键点】JSON-LD 和 meta 标签有什么区别？
  // ------------------------------------------------------------
  // 两者互补，不冲突：
  //
  //   meta 标签：
  //     - 作用：给搜索引擎看标题、摘要、索引指令
  //     - 表现：影响搜索结果的标题和描述
  //     - 形式：<meta name="..." content="...">
  //
  //   JSON-LD：
  //     - 作用：给搜索引擎看结构化语义
  //     - 表现：可能触发富媒体摘要（评分星星、价格、面包屑）
  //     - 形式：<script type="application/ld+json">{...}</script>
  // ============================================================

  // ===== 2. 课程结构化数据（Course JSON-LD）=====

  // 这段对象最终会以 <script type="application/ld+json"> 输出到 head
  // 作用：让 Google / Bing 理解“这是一个课程”，可能显示评分星星、价格等
  const courseJsonLd = {

    // 【关键点】'@context' 和 '@type' 为什么加引号？
    // 因为 @ 不是合法的 JS 标识符，作为对象 key 必须加引号。
    // '@context'：固定写法，声明这是 schema.org 词汇表
    '@context': 'https://schema.org',
    // '@type'：声明类型为 Course（课程）
    '@type': 'Course',

    // 课程名
    name: name,

    // 课程描述：优先用完整的 rawDesc，没有再用截断的 desc
    description: rawDesc || desc,

    // 课程封面图（绝对 URL）
    image: cover,

    // 课程页面的规范地址
    url: url,

    // 内容语言
    inLanguage: 'zh-CN',

    // 提供方（开课机构）
    provider: {
      '@type': 'Organization',
      name: '天机学堂',
      // sameAs：告诉搜索引擎这个机构的官网是哪个，用于实体关联
      sameAs: 'https://你的域名',
    },

    // ============================================================
    // 【关键点】...(条件 ? { ... } : {}) 是什么？
    // ------------------------------------------------------------
    // 这是 ES6 的对象展开 + 三元表达式。
    //
    //   const obj = { a: 1, ...(cond ? { b: 2 } : {}) }
    //
    //   cond 为真：{ b: 2 } 被展开，obj 变成 { a: 1, b: 2 }
    //   cond 为假：{} 被展开，什么也不加，obj 还是 { a: 1 }
    //
    // 好处：不必写 if 语句，可以在一段对象字面量里按条件加字段。
    // 下面这几处都用到了这个技巧。
    // ============================================================

    // 授课老师：只有 baseClassTeacher 有 name 时才加
    ...(baseClassTeacher.value?.name
      ? {
          instructor: {
            '@type': 'Person',
            name: baseClassTeacher.value.name,
            // 老师头像：有才加
            ...(baseClassTeacher.value.icon
              ? { image: baseClassTeacher.value.icon }
              : {}),
          },
        }
      : {}),

    // 评分：只有 data.score 有值时才加
    // 有评分后，搜索结果可能显示星星
    ...(data.score
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            // 你的 score 是 0~100，除以 10 变成 0~10
            // toFixed(1) 保留一位小数
            ratingValue: (data.score / 10).toFixed(1),
            bestRating: '5',
            worstRating: '1',
            // 评价人数，没有就默认 1
            ratingCount: data.evaluationNum || 1,
          },
        }
      : {}),

    // 价格 / 免费信息
    offers: {
      '@type': 'Offer',
      // 你的 price 单位是分，除以 100 变成元，保留两位小数
      price: (data.price / 100).toFixed(2),
      priceCurrency: 'CNY',
      // 表示“有货/可购买”
      availability: 'https://schema.org/InStock',
      url: url,
      // 只有付费课程才加“有效期起始日”
      // 免费课程加 validFrom 反而奇怪
      ...(data.price === '0'
        ? {}
        : {
            validFrom: new Date().toISOString().slice(0, 10),
          }),
    },

    // 课程章节列表：只有 classListData 有数据时才加
    // slice(0, 50) 只取前 50 个，避免 JSON-LD 太大
    ...(classListData.value?.length
      ? {
          hasCourseInstance: classListData.value.slice(0, 50).map((item) => ({
            '@type': 'CourseInstance',
            name: item.name,
            // 在线课程
            courseMode: 'online',
          })),
        }
      : {}),
  }

  // ===== 3. 面包屑结构化数据（BreadcrumbList JSON-LD）=====

  // cateNames 形如 "后端开发/Java/Spring"
  // split('/') 拆成数组，filter(Boolean) 去掉空字符串
  const cateNames = (data.cateNames || '').split('/').filter(Boolean)

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',

    // 【关键点】itemListElement 的 position 为什么从 1 开始？
    // schema.org 规定 ListItem 的 position 从 1 开始递增，
    // 表示面包屑的顺序，不能从 0 开始。
    itemListElement: [
      // 第一项：首页
      {
        '@type': 'ListItem',
        position: 1,
        name: '首页',
        item: 'https://你的域名',
      },
      // 中间项：每个分类，position 从 2 开始
      ...cateNames.map((cate: string, i: number) => ({
        '@type': 'ListItem',
        // i 从 0 开始，所以 +2
        position: i + 2,
        name: cate,
        item: `https://你的域名/course?category=${encodeURIComponent(cate)}`,
      })),
      // 最后一项：当前课程
      {
        '@type': 'ListItem',
        position: cateNames.length + 2,
        name: name,
        item: url,
      },
    ],
  }

  // ===== 4. 返回最终要写入 head 的内容 =====

  return {
    // 页面标题，格式：课程名 - 品牌 | 定位
    title: `${name} - 天机学堂课程 | 黑马程序员旗下IT职业教育`,

    meta: [
      // 搜索结果摘要
      { name: 'description', content: desc },

      // keywords 现代 SEO 权重很低，保留也无妨
      {
        name: 'keywords',
        content: `${name},${data.cateNames || ''},天机学堂,黑马程序员,IT培训,在线课程`,
      },

      // 允许索引、允许跟踪链接（详情页要收录）
      { name: 'robots', content: 'index, follow' },

      // ===== 社交分享（Open Graph / Twitter Card）=====
      // 用户把链接分享到微信、微博、Twitter 时显示的预览信息
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: name },
      { property: 'og:description', content: desc },
      { property: 'og:image', content: cover },
      { property: 'og:url', content: url },
      // Twitter 大图卡片
      { name: 'twitter:card', content: 'summary_large_image' },
    ],

    // canonical：声明规范网址，避免重复内容
    link: [{ rel: 'canonical', href: url }],

    // 结构化数据，以 <script type="application/ld+json"> 输出
    script: [
      {
        type: 'application/ld+json',
        // innerHTML 是 JSON 字符串
        innerHTML: JSON.stringify(courseJsonLd),
      },
      {
        type: 'application/ld+json',
        innerHTML: JSON.stringify(breadcrumbJsonLd),
      },
    ],
  }
})
</script>

<template>
  <div id="classDetails_Index"></div>
</template>

<style lang="scss" scoped src="./index.scss">
</style>
