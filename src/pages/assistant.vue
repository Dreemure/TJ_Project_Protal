<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import {
  aiFetch,
  aiRequest,
  streamChat,
  type AiSession,
  type AiMessage,
  type AiCourse,
  type AiReference,
  type AiVote,
} from '@/api/aigc'
const router = useRouter()
const capabilities = ref({ chatEnabled: false, audioEnabled: false })
const initializing = ref(true)
const history = ref<AiSession[]>([]),
  messages = ref<AiMessage[]>([]),
  courses = ref<AiCourse[]>([])
const sessionId = ref(''),
  question = ref(''),
  busy = ref(false),
  error = ref(''),
  feed = ref<HTMLElement>()
const orderIds = ref<string[]>([])
let controller: AbortController | undefined
let audioUrl = ''
async function refresh() {
  history.value = await aiRequest<AiSession[]>('/session/history')
}
async function create() {
  if (busy.value) return
  await createSession()
}
async function createSession() {
  const session = await aiRequest<AiSession>('/session', { method: 'POST' })
  sessionId.value = session.id
  messages.value = []
  courses.value = []
  orderIds.value = []
  await refresh()
}
async function select(session: AiSession) {
  if (busy.value) return
  const next = await aiRequest<AiMessage[]>('/session/' + session.id)
  if (busy.value) return
  sessionId.value = session.id
  courses.value = []
  orderIds.value = []
  messages.value = next
}
async function remove(session: AiSession) {
  if (busy.value || !window.confirm('删除这个会话？')) return
  try {
    await aiRequest('/session/history?sessionId=' + session.id, { method: 'DELETE' })
    if (sessionId.value === session.id) await create()
    await refresh()
  } catch (e) {
    showError(e)
  }
}
async function rename(session: AiSession) {
  const title = window.prompt('会话标题', session.title)
  if (!title?.trim() || busy.value) return
  try {
    await aiRequest(
      '/session/history?sessionId=' + session.id + '&title=' + encodeURIComponent(title),
      { method: 'PUT' },
    )
    await refresh()
  } catch (e) {
    showError(e)
  }
}
function showError(e: unknown) {
  error.value = e instanceof Error ? e.message : '操作失败'
}
async function send(regenerateMessageId?: string) {
  const previous = regenerateMessageId ? messages.value.slice(-2) : []
  const text = previous[0]?.content ?? question.value.trim()
  if (!text || busy.value || initializing.value || !capabilities.value.chatEnabled) return
  error.value = ''
  courses.value = []
  orderIds.value = []
  busy.value = true
  controller = new AbortController()
  let answer: AiMessage | undefined
  try {
    if (!sessionId.value) await createSession()
    if (controller.signal.aborted) return
    if (regenerateMessageId) messages.value.splice(-2)
    else question.value = ''
    messages.value.push({ role: 'user', content: text }, { role: 'assistant', content: '' })
    answer = messages.value[messages.value.length - 1]!
    const reply = answer
    await streamChat(
      sessionId.value,
      text,
      controller.signal,
      (event) => {
        if (event.eventType === 'data') reply.content += String(event.eventData)
        if (event.eventType === 'message') reply.id = String(event.eventData)
        if (event.eventType === 'references') reply.references = event.eventData as AiReference[]
        if (event.eventType === 'param') {
          const tool = event.eventData as { name: string; data: unknown }
          if (tool.name === 'searchCourses') courses.value = tool.data as AiCourse[]
          if (tool.name === 'courseInfo') courses.value = [tool.data as AiCourse]
          if (tool.name === 'prePlaceOrder')
            orderIds.value = ((tool.data as { courses?: AiCourse[] }).courses ?? []).map((course) =>
              String(course.id),
            )
        }
        void nextTick(() => feed.value?.scrollTo({ top: feed.value.scrollHeight }))
      },
      regenerateMessageId,
    )
  } catch (e) {
    if (!(e instanceof DOMException && e.name === 'AbortError')) {
      showError(e)
      if (!regenerateMessageId && !answer?.id) question.value = text
    }
  } finally {
    if (answer && regenerateMessageId && !answer.id) {
      messages.value.splice(-2, 2, ...previous)
    } else if (answer && !answer.content) {
      messages.value.splice(-2)
      question.value = text
    }
    busy.value = false
    controller = undefined
    await refresh().catch(showError)
  }
}
async function stop() {
  try {
    await aiRequest('/chat/stop?sessionId=' + sessionId.value, { method: 'POST' })
  } catch (e) {
    showError(e)
    controller?.abort()
  }
}
async function feedback(message: AiMessage, vote: AiVote) {
  const choice = vote === message.feedback ? 'clear' : vote
  try {
    await aiRequest('/session/' + sessionId.value + '/feedback', {
      method: 'PUT',
      body: JSON.stringify({ messageId: message.id, vote: choice }),
    })
    message.feedback = choice === 'clear' ? undefined : choice
  } catch (e) {
    showError(e)
  }
}
async function speak(content: string) {
  try {
    const response = await aiFetch('/audio/tts-stream', { method: 'POST', body: content })
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    audioUrl = URL.createObjectURL(await response.blob())
    await new Audio(audioUrl).play()
  } catch (e) {
    showError(e)
  }
}
async function transcribe(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    const form = new FormData()
    form.append('audioFile', file)
    question.value = await aiRequest<string>('/audio/stt', { method: 'POST', body: form })
  } catch (e) {
    showError(e)
  }
}
onMounted(async () => {
  try {
    capabilities.value = await aiRequest('/capabilities')
    await refresh()
    if (history.value[0]) await select(history.value[0])
    else await create()
  } catch (e) {
    showError(e)
  } finally {
    initializing.value = false
  }
})
onBeforeUnmount(() => {
  controller?.abort()
  if (audioUrl) URL.revokeObjectURL(audioUrl)
})
</script>
<template>
  <main class="assistant">
    <aside>
      <button :disabled="busy" @click="create().catch(showError)">＋ 新会话</button>
      <h2>最近的对话</h2>
      <div v-for="session in history" :key="session.id" class="session">
        <button
          :disabled="busy"
          :class="{ selected: sessionId === session.id }"
          @click="select(session).catch(showError)"
        >
          {{ session.title }}
        </button>
        <button :disabled="busy" aria-label="修改标题" @click="rename(session)">改名</button
        ><button :disabled="busy" aria-label="删除会话" @click="remove(session)">删除</button>
      </div>
    </aside>
    <section>
      <h1>天机学习助手</h1>
      <p v-if="!initializing && !capabilities.chatEnabled" role="status">
        学习助手暂未启用，会话记录仍可查看。
      </p>
      <p>聊知识、找课程，也可以一起安排学习计划。</p>
      <div ref="feed" class="messages" aria-live="polite">
        <p v-if="!messages.length" class="empty">试试问：我想学习 Java，应该从哪里开始？</p>
        <article v-for="(message, index) in messages" :key="index" :class="message.role">
          <b>{{ message.role === 'user' ? '我' : '学习助手' }}</b>
          <p>{{ message.content || (busy ? '正在思考…' : '暂无回复') }}</p>
          <details v-if="message.references?.length">
            <summary>参考资料</summary>
            <ol>
              <li v-for="(source, sourceIndex) in message.references" :key="sourceIndex">
                <strong>{{ source.title }}{{ source.source ? ' · ' + source.source : '' }}</strong>
                <p>{{ source.text }}</p>
              </li>
            </ol>
          </details>
          <button
            v-if="
              message.role === 'assistant' && message.content && !busy && capabilities.audioEnabled
            "
            @click="speak(message.content)"
          >
            朗读
          </button>
          <template v-if="message.id && !busy">
            <button :aria-pressed="message.feedback === 'up'" @click="feedback(message, 'up')">
              {{ message.feedback === 'up' ? '已赞' : '有用' }}
            </button>
            <button :aria-pressed="message.feedback === 'down'" @click="feedback(message, 'down')">
              {{ message.feedback === 'down' ? '已标记' : '无用' }}
            </button>
            <button
              :aria-pressed="message.feedback === 'report'"
              @click="feedback(message, 'report')"
            >
              {{ message.feedback === 'report' ? '已举报' : '举报' }}
            </button>
            <button v-if="index === messages.length - 1" @click="send(message.id)">重新生成</button>
          </template>
        </article>
      </div>
      <div v-if="courses.length" class="courses">
        <button
          v-for="course in courses"
          :key="course.id"
          @click="router.push({ path: '/classDetails', query: { id: String(course.id) } })"
        >
          {{ course.name }} · ¥{{ ((course.price ?? 0) / 100).toFixed(2) }}
        </button>
      </div>
      <button
        v-if="orderIds.length"
        @click="router.push({ path: '/pay/settlement', query: { courseIds: orderIds.join(',') } })"
      >
        查看课程并确认订单
      </button>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <form @submit.prevent="send()">
        <textarea
          v-model="question"
          maxlength="4000"
          :disabled="busy"
          aria-label="你的问题"
          placeholder="输入问题…"
          @keydown.ctrl.enter.prevent="send()"
        />
        <div class="actions">
          <label
            >上传语音<input
              type="file"
              accept="audio/*"
              :disabled="busy || !capabilities.audioEnabled"
              @change="transcribe" /></label
          ><button v-if="busy" type="button" @click="stop">停止生成</button
          ><button
            v-else
            type="submit"
            :disabled="!question.trim() || initializing || !capabilities.chatEnabled"
          >
            发送
          </button>
        </div>
      </form>
      <small>回答仅供学习参考，课程与价格请以详情页为准。</small>
    </section>
  </main>
</template>
<style scoped>
.assistant {
  display: grid;
  grid-template-columns: 240px 1fr;
  max-width: 1200px;
  margin: 32px auto;
  gap: 28px;
  padding: 20px;
  color: #243044;
}
aside {
  border-right: 1px solid #e5e7eb;
  padding-right: 18px;
}
h1 {
  font-size: 28px;
}
h2 {
  font-size: 15px;
  margin: 24px 0;
}
button {
  border: 1px solid #dce3ed;
  border-radius: 8px;
  background: white;
  padding: 8px 12px;
  cursor: pointer;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
.session {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 12px;
}
.session > button:first-child {
  width: 100%;
  text-align: left;
}
.selected {
  background: #edf5ff;
}
.messages {
  height: 48vh;
  overflow: auto;
  padding: 16px 0;
}
.messages article {
  background: #f4f7fb;
  border-radius: 12px;
  padding: 16px;
  margin: 12px 0;
}
.messages .user {
  background: #eaf3ff;
  margin-left: 12%;
}
.messages p {
  white-space: pre-wrap;
  line-height: 1.8;
}
.empty {
  color: #64748b;
}
textarea {
  width: 100%;
  min-height: 90px;
  padding: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  box-sizing: border-box;
}
.actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 10px 0;
}
.actions input {
  max-width: 190px;
}
.courses {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.error {
  color: #bd2525;
}
small {
  color: #64748b;
}
@media (max-width: 700px) {
  .assistant {
    grid-template-columns: 1fr;
    margin: 8px auto;
  }
  aside {
    border: 0;
    max-height: 160px;
    overflow: auto;
  }
  .messages {
    height: 44vh;
  }
}
</style>
