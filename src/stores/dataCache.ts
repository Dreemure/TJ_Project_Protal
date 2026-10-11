import type { CategoryNode } from '@/api/types'
import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * 跨页面传递的松散数据结构。
 *
 * 这些缓存字段承载的是「上一步页面拿到的接口数据」，字段随业务变化，
 * 所以这里用 `Record<string, unknown>` 而不是 `any`：
 * 读取方需要显式收窄，避免 any 一路扩散到模板里。
 */
type LooseRecord = Record<string, unknown>

export const useDataCacheStore = defineStore(
  'dataCache',
  () => {
    // 存储课程分类（三级树）。
    // 用 CategoryNode 而不是宽松 Record：Header / ClassCategory 消费时不必再强转。
    const courseClassDataes = ref<CategoryNode[]>([])

    // 搜索关键词存储
    const searchKey = ref('')
    const askDetails = ref('22')

    // 学习相关信息存储
    const learingDataes = ref({
      classDetailsData: {} as LooseRecord, // 课程详情的信息 - 打开课程详情时写入
      teacherData: {} as LooseRecord, // 讲师信息 - 打开课程详情时写入
      classSectionMap: {} as LooseRecord, // 小节信息
      classCatalogs: {} as LooseRecord, // 目录信息
      planData: {} as LooseRecord, // 课程计划信息
    })

    // 视频的当前播放数据存储
    const currentPlayData = ref<LooseRecord>({})

    // 订单的课程信息
    const orderClassInfo = ref<LooseRecord>({})

    // 当前浏览的课程信息
    const currentCourseInfo = ref<LooseRecord>({})

    // 当前学习课程的信息
    const myLearnClassInfo = ref<LooseRecord>({})

    // ---------- actions ----------
    const setCurrentCourseInfo = (data: LooseRecord) => {
      currentCourseInfo.value = data
    }

    const setAskDetails = (data: string) => {
      askDetails.value = data
    }

    const setSearchKey = (data: string) => {
      searchKey.value = data
    }

    const setLearingDataes = (data: typeof learingDataes.value) => {
      learingDataes.value = data
    }

    const setCurrentPlayData = (data: LooseRecord) => {
      currentPlayData.value = data
    }

    const setOrderClassInfo = (data: LooseRecord) => {
      orderClassInfo.value = data
    }

    const setCourseClassDataes = (data: CategoryNode[]) => {
      courseClassDataes.value = data
    }

    const setMyLearnClassInfo = (data: LooseRecord) => {
      myLearnClassInfo.value = data
    }

    return {
      // state
      courseClassDataes,
      searchKey,
      askDetails,
      learingDataes,
      currentPlayData,
      orderClassInfo,
      currentCourseInfo,
      myLearnClassInfo,

      // actions
      setCurrentCourseInfo,
      setAskDetails,
      setSearchKey,
      setLearingDataes,
      setCurrentPlayData,
      setOrderClassInfo,
      setCourseClassDataes,
      setMyLearnClassInfo,
    }
  },
  {
    persist: {
      key: 'dataCache',
      storage: localStorage,
    },
  },
)
