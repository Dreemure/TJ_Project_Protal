<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Dialog from 'primevue/dialog'
import {
  AiRequestError,
  aiFetch,
  aiRequest,
  streamChat,
  type AiCourse,
  type AiMessage,
  type AiReference,
  type AiSession,
  type AiVote,
} from '@/api/aigc'
import { usePageSeo } from '@/composables/usePageSeo'
import { useUserStore } from '@/stores/user'

usePageSeo({ title: '学习助手', indexing: 'protected', canonicalPath: null })

interface ChatMessage extends AiMessage {
  courses?: AiCourse[]
  orderIds?: string[]
}

const starters = [
  { icon: 'pi-compass', title: '制定学习计划', text: '我每周有 5 小时，怎样从零开始学习 Java？' },
  { icon: 'pi-book', title: '找一门合适的课', text: '推荐几门适合零基础的编程课程，并说明区别。' },
  {
    icon: 'pi-lightbulb',
    title: '弄懂一个概念',
    text: '能用一个生活中的例子讲讲什么是面向对象吗？',
  },
  { icon: 'pi-pencil', title: '练习与复习', text: '给我三道 SQL 查询练习题，先不要给答案。' },
]

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const loginLink = { path: '/login', query: { redirect: '/assistant' } }
const capabilities = ref({ chatEnabled: false, audioEnabled: false })
const loading = ref(false)
const ready = ref(false)
const history = ref<AiSession[]>([])
const messages = ref<ChatMessage[]>([])
const sessionId = ref('')
const question = ref('')
const error = ref('')
const busy = ref(false)
const stopping = ref(false)
const transcribing = ref(false)
const showHistory = ref(false)
const feed = ref<HTMLElement>()
const composer = ref<HTMLTextAreaElement>()
const fileInput = ref<HTMLInputElement>()
type SessionEditMode = 'rename' | 'delete'

interface SessionEdit {
  session: AiSession
  mode: SessionEditMode
}

const sessionEdit = ref<SessionEdit>()
const sessionTitle = ref('')
const savingSession = ref(false)
let controller: AbortController | undefined
let audio: HTMLAudioElement | undefined

const activeSession = computed(() =>
  history.value.find((session) => session.id === sessionId.value),
)
const canSend = computed(() => ready.value && capabilities.value.chatEnabled && userStore.isLogin())
const conversationBusy = computed(() => busy.value || loading.value)

function coursePriceLabel(price?: number | null): string {
  if (price == null) return '查看课程'
  if (price === 0) return '免费'
  return `¥${(price / 100).toFixed(2)}`
}
const composerPlaceholder = computed(() => {
  if (!userStore.isLogin()) return '登录后即可开始对话'
  if (!canSend.value) return '模型可用后即可开始对话'
  return '输入你的问题…'
})

function showError(reason: unknown) {
  if (reason instanceof AiRequestError && reason.status === 401) {
    userStore.logout()
    ready.value = false
    resetConversation()
    history.value = []
  }
  error.value = reason instanceof Error ? reason.message : '操作失败，请稍后重试。'
}

function scrollToLatest(force = false) {
  const panel = feed.value
  if (!panel) return
  const nearBottom = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 130
  if (force || nearBottom) {
    void nextTick(() => panel.scrollTo({ top: panel.scrollHeight }))
  }
}

async function refreshHistory() {
  history.value = await aiRequest<AiSession[]>('/session/history')
}

function resetConversation() {
  sessionId.value = ''
  messages.value = []
  question.value = ''
  showHistory.value = false
}

function newConversation() {
  resetConversation()
  error.value = ''
  void nextTick(() => composer.value?.focus())
}

async function selectSession(session: AiSession) {
  if (busy.value || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const next = await aiRequest<AiMessage[]>('/session/' + encodeURIComponent(session.id))
    sessionId.value = session.id
    messages.value = next
    showHistory.value = false
    scrollToLatest(true)
  } catch (reason) {
    showError(reason)
  } finally {
    loading.value = false
  }
}

async function initialize() {
  if (!userStore.isLogin()) return
  loading.value = true
  ready.value = false
  error.value = ''
  try {
    const [features, sessions] = await Promise.all([
      aiRequest<typeof capabilities.value>('/capabilities'),
      aiRequest<AiSession[]>('/session/history'),
    ])
    capabilities.value = features
    history.value = sessions
    ready.value = true
  } catch (reason) {
    showError(reason)
  } finally {
    loading.value = false
  }
  if (ready.value && history.value[0]) await selectSession(history.value[0])
}

function fillPrompt(text: string) {
  question.value = text
  composer.value?.focus()
}

function choosePrompt(index: number) {
  const starter = starters[index]
  if (!starter) return
  if (userStore.isLogin()) {
    fillPrompt(starter.text)
    return
  }
  void router.push({ path: '/login', query: { redirect: '/assistant?prompt=' + index } })
}

async function send(regenerateMessageId?: string) {
  const previous = regenerateMessageId ? messages.value.slice(-2) : []
  const text = previous[0]?.content ?? question.value.trim()
  if (!text || busy.value || loading.value || !canSend.value) return
  error.value = ''
  busy.value = true
  const request = new AbortController()
  controller = request
  let pending = false
  try {
    if (!sessionId.value) {
      const session = await aiRequest<AiSession>('/session', {
        method: 'POST',
        signal: request.signal,
      })
      sessionId.value = session.id
    }
    if (request.signal.aborted) return
    if (regenerateMessageId) messages.value.splice(-2)
    else question.value = ''
    messages.value.push({ role: 'user', content: text }, { role: 'assistant', content: '' })
    pending = true
    const reply = messages.value[messages.value.length - 1]!
    scrollToLatest(true)

    await streamChat(
      sessionId.value,
      text,
      request.signal,
      (event) => {
        if (event.eventType === 'data') reply.content += String(event.eventData)
        if (event.eventType === 'message') reply.id = String(event.eventData)
        if (event.eventType === 'references') reply.references = event.eventData as AiReference[]
        if (event.eventType === 'param') {
          const tool = event.eventData as { name: string; data: unknown }
          if (tool.name === 'searchCourses') reply.courses = tool.data as AiCourse[]
          if (tool.name === 'courseInfo') reply.courses = [tool.data as AiCourse]
          if (tool.name === 'prePlaceOrder') {
            reply.orderIds = ((tool.data as { courses?: AiCourse[] }).courses ?? []).map((course) =>
              String(course.id),
            )
          }
        }
        scrollToLatest()
      },
      regenerateMessageId,
    )
    if (!reply.content && !reply.courses?.length && !reply.orderIds?.length) {
      throw new Error('这次没有收到回复，可以重新发送。')
    }
    pending = false
  } catch (reason) {
    const reply = messages.value.at(-1)
    if (pending && !reply?.id && (regenerateMessageId || !reply?.content)) {
      messages.value.splice(-2, 2, ...previous)
      if (!regenerateMessageId) question.value = text
    }
    if (!request.signal.aborted) showError(reason)
  } finally {
    controller = undefined
    busy.value = false
    if (userStore.isLogin()) await refreshHistory().catch(showError)
  }
}

async function stop() {
  if (!controller || stopping.value) return
  stopping.value = true
  try {
    if (sessionId.value) {
      await aiRequest('/chat/stop?sessionId=' + encodeURIComponent(sessionId.value), {
        method: 'POST',
      })
    } else {
      controller.abort()
    }
  } catch (reason) {
    controller?.abort()
    showError(reason)
  } finally {
    stopping.value = false
  }
}

function openSessionEdit(session: AiSession, mode: SessionEditMode) {
  sessionTitle.value = session.title
  sessionEdit.value = { session, mode }
}

async function saveSessionEdit() {
  const edit = sessionEdit.value
  if (!edit || savingSession.value) return
  const title = sessionTitle.value.trim()
  if (edit.mode === 'rename' && !title) return
  savingSession.value = true
  error.value = ''
  const params = new URLSearchParams({ sessionId: edit.session.id })
  if (edit.mode === 'rename') params.set('title', title)
  try {
    await aiRequest('/session/history?' + params.toString(), {
      method: edit.mode === 'rename' ? 'PUT' : 'DELETE',
    })
    if (edit.mode === 'delete' && sessionId.value === edit.session.id) resetConversation()
    sessionEdit.value = undefined
    await refreshHistory()
  } catch (reason) {
    sessionEdit.value = undefined
    showError(reason)
  } finally {
    savingSession.value = false
  }
}

async function feedback(message: AiMessage, vote: AiVote) {
  const choice = vote === message.feedback ? 'clear' : vote
  try {
    await aiRequest('/session/' + encodeURIComponent(sessionId.value) + '/feedback', {
      method: 'PUT',
      body: JSON.stringify({ messageId: message.id, vote: choice }),
    })
    message.feedback = choice === 'clear' ? undefined : choice
  } catch (reason) {
    showError(reason)
  }
}

function clearAudio() {
  if (!audio) return
  audio.pause()
  URL.revokeObjectURL(audio.src)
  audio = undefined
}

async function speak(content: string) {
  try {
    const response = await aiFetch('/audio/tts-stream', { method: 'POST', body: content })
    clearAudio()
    audio = new Audio(URL.createObjectURL(await response.blob()))
    await audio.play()
  } catch (reason) {
    showError(reason)
  }
}

async function transcribe(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !canSend.value) return
  const form = new FormData()
  form.append('audioFile', file)
  transcribing.value = true
  error.value = ''
  try {
    fillPrompt(await aiRequest<string>('/audio/stt', { method: 'POST', body: form }))
  } catch (reason) {
    showError(reason)
  } finally {
    transcribing.value = false
  }
}

onMounted(() => {
  const prompt = route.query.prompt
  if (typeof prompt === 'string' && /^[0-9]+$/.test(prompt)) {
    question.value = starters[Number(prompt)]?.text ?? ''
  }
  void initialize()
})
onBeforeUnmount(() => {
  controller?.abort()
  clearAudio()
})
</script>

<template>
  <main class="study relative grid overflow-hidden">
    <aside
      id="study-history"
      class="study-sidebar flex min-h-0 flex-col bg-white"
      :class="{ 'history-open': showHistory }"
    >
      <div class="study-brand flex items-center gap-0.65rem">
        <span class="brand-icon"><i class="pi pi-sparkles" aria-hidden="true"></i></span>
        <span>学习助手</span>
      </div>
      <button
        type="button"
        class="new-chat w-full flex items-center justify-center gap-0.65rem"
        :disabled="conversationBusy"
        @click="newConversation"
      >
        <i class="pi pi-plus" aria-hidden="true"></i> 新建对话
      </button>

      <h2>最近对话</h2>
      <p v-if="!userStore.isLogin()" class="history-hint">登录后可保存和继续对话。</p>
      <p v-else-if="!history.length && !loading" class="history-hint">暂无对话。</p>
      <ul v-else class="history-list m-0 min-h-0 list-none overflow-auto">
        <li
          v-for="session in history"
          :key="session.id"
          :class="{ 'current-session': session.id === sessionId }"
        >
          <button
            type="button"
            class="history-item min-w-0 flex flex-1 items-center gap-0.65rem text-left"
            :title="session.title"
            :aria-current="session.id === sessionId ? 'true' : undefined"
            :disabled="conversationBusy"
            @click="selectSession(session)"
          >
            <i class="pi pi-comment" aria-hidden="true"></i>
            <span>{{ session.title || '未命名对话' }}</span>
          </button>
          <button
            type="button"
            class="history-action"
            aria-label="修改标题"
            :disabled="conversationBusy"
            @click="openSessionEdit(session, 'rename')"
          >
            <i class="pi pi-pencil" aria-hidden="true"></i>
          </button>
          <button
            type="button"
            class="history-action"
            aria-label="删除会话"
            :disabled="busy || loading"
            @click="openSessionEdit(session, 'delete')"
          >
            <i class="pi pi-trash" aria-hidden="true"></i>
          </button>
        </li>
      </ul>
      <router-link to="/classSearch" class="browse-link mt-auto flex items-center gap-0.65rem">
        <i class="pi pi-book" aria-hidden="true"></i> 浏览课程库
        <i class="pi pi-arrow-up-right" aria-hidden="true"></i>
      </router-link>
    </aside>

    <section class="study-chat grid min-h-0 min-w-0" aria-labelledby="study-title">
      <header class="chat-header flex items-center justify-between gap-0.75rem bg-white">
        <button
          type="button"
          class="history-toggle icon-button"
          aria-label="对话历史"
          aria-controls="study-history"
          :aria-expanded="showHistory"
          @click="showHistory = !showHistory"
        >
          <i class="pi pi-history" aria-hidden="true"></i>
        </button>
        <div class="chat-heading min-w-0">
          <h1 id="study-title">天机学习助手</h1>
          <span v-if="activeSession">{{ activeSession.title }}</span>
        </div>
        <button
          type="button"
          class="mobile-new icon-button"
          aria-label="新建对话"
          :disabled="conversationBusy"
          @click="newConversation"
        >
          <i class="pi pi-plus" aria-hidden="true"></i>
        </button>
      </header>

      <div v-if="!userStore.isLogin()" class="study-notice">
        <i class="pi pi-lock" aria-hidden="true"></i>
        <span>登录后即可提问，并在这里查看对话历史。</span>
        <router-link :to="loginLink">
          登录 <i class="pi pi-arrow-right" aria-hidden="true"></i>
        </router-link>
      </div>
      <div v-else-if="loading || (ready && !canSend)" class="study-notice" role="status">
        <i :class="loading ? 'pi pi-spin pi-spinner' : 'pi pi-info-circle'" aria-hidden="true"></i>
        <span>{{ loading ? '正在加载对话…' : '学习助手暂未启用，会话记录仍可查看。' }}</span>
        <router-link v-if="!loading" to="/classSearch">浏览课程</router-link>
      </div>

      <div ref="feed" class="chat-scroll">
        <div v-if="!messages.length" class="welcome">
          <h2>今天想学点什么？</h2>
          <p>找一门课、弄懂一个概念，或为自己安排一份学习计划。</p>
          <div class="starter-grid">
            <button
              v-for="(starter, index) in starters"
              :key="starter.title"
              type="button"
              class="starter"
              :disabled="busy || loading || (userStore.isLogin() && !canSend)"
              @click="choosePrompt(index)"
            >
              <i class="pi" :class="starter.icon" aria-hidden="true"></i>
              <span>
                <strong>{{ starter.title }}</strong>
                <small>{{ starter.text }}</small>
              </span>
              <i class="pi pi-arrow-up-right starter-arrow" aria-hidden="true"></i>
            </button>
          </div>
        </div>
        <div v-else class="chat-feed" role="log" aria-label="对话消息">
          <article
            v-for="(message, index) in messages"
            :key="index"
            class="chat-turn"
            :class="message.role"
          >
            <span class="turn-icon">
              <i
                class="pi"
                :class="message.role === 'user' ? 'pi-user' : 'pi-sparkles'"
                aria-hidden="true"
              ></i>
            </span>
            <div class="turn-body">
              <strong class="turn-name">{{ message.role === 'user' ? '我' : '学习助手' }}</strong>
              <p class="turn-text">
                {{ message.content || (busy ? '正在思考…' : '暂无文本回复') }}
              </p>
              <details v-if="message.references?.length" class="references">
                <summary>参考资料（{{ message.references.length }}）</summary>
                <ol>
                  <li v-for="(source, sourceIndex) in message.references" :key="sourceIndex">
                    <strong>{{ source.title }}</strong>
                    <small v-if="source.source"> · {{ source.source }}</small>
                    <p>{{ source.text }}</p>
                  </li>
                </ol>
              </details>

              <div v-if="message.courses?.length" class="course-results">
                <router-link
                  v-for="course in message.courses"
                  :key="course.id"
                  :to="{ path: '/classDetails', query: { id: String(course.id) } }"
                  class="course-result"
                >
                  <i class="pi pi-book" aria-hidden="true"></i>
                  <span>{{ course.name }}</span>
                  <strong>{{ coursePriceLabel(course.price) }}</strong>
                </router-link>
              </div>
              <router-link
                v-if="message.orderIds?.length"
                class="checkout-link"
                :to="{ path: '/pay/settlement', query: { courseIds: message.orderIds.join(',') } }"
              >
                查看课程并确认订单 <i class="pi pi-arrow-right" aria-hidden="true"></i>
              </router-link>

              <div v-if="message.role === 'assistant' && !busy" class="reply-actions">
                <button
                  v-if="message.content && capabilities.audioEnabled"
                  type="button"
                  aria-label="朗读"
                  title="朗读"
                  @click="speak(message.content)"
                >
                  <i class="pi pi-volume-up" aria-hidden="true"></i>
                </button>
                <template v-if="message.id">
                  <button
                    type="button"
                    aria-label="有用"
                    title="有用"
                    :aria-pressed="message.feedback === 'up'"
                    @click="feedback(message, 'up')"
                  >
                    <i class="pi pi-thumbs-up" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    aria-label="无用"
                    title="无用"
                    :aria-pressed="message.feedback === 'down'"
                    @click="feedback(message, 'down')"
                  >
                    <i class="pi pi-thumbs-down" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    aria-label="举报"
                    title="举报"
                    :aria-pressed="message.feedback === 'report'"
                    @click="feedback(message, 'report')"
                  >
                    <i class="pi pi-flag" aria-hidden="true"></i>
                  </button>
                  <button
                    v-if="canSend && index === messages.length - 1"
                    type="button"
                    aria-label="重新生成"
                    title="重新生成"
                    @click="send(message.id)"
                  >
                    <i class="pi pi-refresh" aria-hidden="true"></i>
                  </button>
                </template>
              </div>
            </div>
          </article>
        </div>
      </div>

      <div class="composer-area">
        <div v-if="error" class="inline-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
          <span>{{ error }}</span>
          <button v-if="userStore.isLogin() && !ready" type="button" @click="initialize">
            重试
          </button>
          <button v-else type="button" aria-label="关闭提示" @click="error = ''">
            <i class="pi pi-times" aria-hidden="true"></i>
          </button>
        </div>
        <form class="composer" @submit.prevent="send()">
          <textarea
            ref="composer"
            v-model="question"
            maxlength="4000"
            rows="2"
            :disabled="busy || loading || !canSend"
            :placeholder="composerPlaceholder"
            aria-label="你的问题"
            @keydown.ctrl.enter.prevent="send()"
            @keydown.meta.enter.prevent="send()"
          />
          <div class="composer-actions">
            <button
              v-if="capabilities.audioEnabled"
              type="button"
              class="upload-audio"
              :disabled="busy || transcribing || !canSend"
              @click="fileInput?.click()"
            >
              <i class="pi pi-microphone" aria-hidden="true"></i>
              {{ transcribing ? '正在识别…' : '上传语音' }}
            </button>
            <input ref="fileInput" type="file" accept="audio/*" hidden @change="transcribe" />
            <button
              v-if="busy"
              type="button"
              class="send-button"
              :disabled="stopping"
              @click="stop"
            >
              <i class="pi pi-stop" aria-hidden="true"></i> 停止生成
            </button>
            <button
              v-else
              type="submit"
              class="send-button"
              :disabled="!question.trim() || !canSend || loading"
            >
              发送 <i class="pi pi-arrow-up" aria-hidden="true"></i>
            </button>
          </div>
        </form>
        <p class="composer-note">
          学习建议仅供参考。<span v-if="canSend">Ctrl / ⌘ + Enter 发送</span>
        </p>
      </div>
    </section>

    <Dialog
      :visible="!!sessionEdit"
      :header="sessionEdit?.mode === 'rename' ? '修改对话标题' : '删除对话'"
      modal
      :style="{ width: 'min(26rem, 92vw)' }"
      :closable="!savingSession"
      :close-on-escape="!savingSession"
      @update:visible="
        (visible) => {
          if (!visible) sessionEdit = undefined
        }
      "
    >
      <form class="session-form" @submit.prevent="saveSessionEdit">
        <label v-if="sessionEdit?.mode === 'rename'">
          对话标题
          <input v-model="sessionTitle" maxlength="60" required />
        </label>
        <p v-else>删除后，这段对话的记录将无法恢复。</p>
        <div class="session-form-actions">
          <button type="button" :disabled="savingSession" @click="sessionEdit = undefined">
            取消
          </button>
          <button
            type="submit"
            class="send-button"
            :disabled="savingSession || (sessionEdit?.mode === 'rename' && !sessionTitle.trim())"
          >
            {{ sessionEdit?.mode === 'rename' ? '保存' : '删除对话' }}
          </button>
        </div>
      </form>
    </Dialog>
  </main>
</template>

<style scoped src="./assistant.scss" lang="scss"></style>
