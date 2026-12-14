<script setup lang="ts">
/**
 * 富文本编辑器封装（基于 aieditor-team/AiEditor v2）。
 *
 * - 支持 Vue 3 `v-model`（读写 HTML 字符串），空段落归一化为空串，便于判断「是否已作答」；
 * - 练习/考试主观题场景默认关闭内置 AI 写作（`enableAi = false`），防止作答时借助 AI 作弊。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AiEditor } from 'aieditor'
import 'aieditor/style.css'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    placeholder?: string
    minHeight?: number
    editable?: boolean
  }>(),
  {
    modelValue: '',
    placeholder: '请输入内容…',
    minHeight: 200,
    editable: true,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'blur'): void
}>()

const containerRef = ref<HTMLElement | null>(null)
let editorInstance: AiEditor | null = null
let lastSyncedHtml = props.modelValue ?? ''

/** 仅包含空段落且无图片/表格/分割线时视为未作答 */
function normalizeHtml(instance: AiEditor): string {
  const html = instance.getHTML()
  const plainText = instance.getText().trim()
  if (!plainText && !/<(img|table|hr|iframe|video|audio)\b/i.test(html)) {
    return ''
  }
  return html
}

onMounted(() => {
  if (!containerRef.value) return
  editorInstance = new AiEditor({
    element: containerRef.value,
    locale: 'zh-CN',
    theme: 'light',
    editable: props.editable,
    placeholder: props.placeholder,
    content: props.modelValue || '',
    toolbar: {
      style: 'compact',
      size: 'small',
      overflow: 'wrap',
    },
    // 考试/练习作答场景关闭内置 AI 对话与浮层写作
    aiChat: false,
    onUpdate: () => {
      if (!editorInstance) return
      const next = normalizeHtml(editorInstance)
      if (next !== lastSyncedHtml) {
        lastSyncedHtml = next
        emit('update:modelValue', next)
      }
    },
    onBlur: () => {
      emit('blur')
    },
  })
})

watch(
  () => props.modelValue,
  (next) => {
    const incoming = next ?? ''
    if (!editorInstance || incoming === lastSyncedHtml) return
    lastSyncedHtml = incoming
    editorInstance.setContent(incoming, false)
  },
)

watch(
  () => props.editable,
  (editable) => {
    editorInstance?.setEditable(editable)
  },
)

onBeforeUnmount(() => {
  editorInstance?.destroy()
  editorInstance = null
})
</script>

<template>
  <div class="rich-text-editor" :style="{ '--editor-min-height': `${minHeight}px` }">
    <div ref="containerRef" class="rich-text-editor__host" />
  </div>
</template>

<style scoped lang="scss">
.rich-text-editor {
  width: 100%;
  border-radius: 6px;
  overflow: hidden;
}

.rich-text-editor__host :deep(.aie-container),
.rich-text-editor__host :deep(.aie-editor) {
  min-height: var(--editor-min-height, 200px);
}

.rich-text-editor__host :deep(.ProseMirror) {
  min-height: calc(var(--editor-min-height, 200px) - 56px);
}
</style>
