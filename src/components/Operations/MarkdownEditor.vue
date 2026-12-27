<template>
  <div class="md-editor" :class="{ 'md-disabled': disabled }" :style="{ '--md-height': rows * 1.6 + 'em' }">
    <div class="md-tools">
      <el-button
        v-for="tool in tools"
        :key="tool.label"
        text size="small"
        :title="tool.hint"
        :aria-pressed="mode === 'edit' && active.includes(tool.mark)"
        :disabled="mode === 'preview' || disabled"
        @mousedown.prevent
        @click="format(tool.mark)"
      >{{ tool.label }}</el-button>
      <div class="md-views">
        <button type="button" :aria-pressed="mode === 'source'" @click="toggle('source')">
          {{ mode === 'source' ? '可视编辑' : '源码' }}
        </button>
        <button type="button" :aria-pressed="mode === 'preview'" @click="toggle('preview')">
          {{ mode === 'preview' ? '继续编辑' : '预览' }}
        </button>
      </div>
    </div>
    <div v-show="mode === 'edit'" ref="surface" class="md-surface" @paste.capture="pasteMarkdown" @keydown.capture="editorKey" />
    <div v-if="mode === 'preview'" class="md-preview">
      <MarkdownPreview v-if="model" :source="model" />
      <span v-else>暂无内容</span>
    </div>
    <el-input
      v-if="mode === 'source'"
      ref="input"
      v-model="model"
      type="textarea"
      :autosize="{ minRows: rows, maxRows: 14 }"
      :maxlength="maxlength"
      :placeholder="placeholder"
      @keydown.ctrl.b.prevent="format('**')"
      @keydown.meta.b.prevent="format('**')"
    />
  </div>
</template>

<script lang="ts">
import Quill, { Delta, Parchment } from 'quill/core'
import Bold from 'quill/formats/bold'

// 前缀仅用于显示和 Markdown 往返，保留原始编号和标题级别。
class MarkdownBlock extends Parchment.Attributor {
  canAdd(node: HTMLElement, value: unknown) {
    return typeof value === 'string' && /^(#{1,3}|[-*+]|\d{1,6}\.|>)[ \t]+$/.test(value) && super.canAdd(node, value)
  }
}
Quill.register(Bold, true)
Quill.register(new MarkdownBlock('mdBlock', 'data-md-block', { scope: Parchment.Scope.BLOCK }), true)
</script>

<script setup lang="ts">
import { ref, nextTick, onMounted, onBeforeUnmount, watch } from '@vue/runtime-core'
import { ElMessage, useFormDisabled } from 'element-plus'
import MarkdownPreview from './MarkdownPreview.vue'
import { blockEdit, formatSelection, readMarkdown, writeMarkdown } from './formatSelection.js'

const props = withDefaults(defineProps<{ rows?: number; maxlength?: number; placeholder?: string }>(), {
  rows: 4,
  placeholder: '输入正文，选中文字设置格式'
})
const model = defineModel<string>()
const disabled = useFormDisabled()
const input = ref<{ textarea?: HTMLTextAreaElement }>()
const surface = ref<HTMLDivElement>()
const mode = ref<'edit' | 'source' | 'preview'>('edit')
const active = ref<string[]>([])
const tools = [
  { label: '加粗', mark: '**', hint: '加粗选中文字，或开启加粗输入（Ctrl+B）' },
  { label: '小标题', mark: '## ', hint: '将选中文字单独设为小标题，未选中时作用于当前段落' },
  { label: '列表', mark: '- ', hint: '将选中段落设为列表' },
  { label: '引用', mark: '> ', hint: '将选中段落设为引用' }
]

let editor: Quill | undefined
let lastSource = ''

function exceedsLimit(value: string) {
  if (!props.maxlength || value.length <= props.maxlength) return false
  ElMessage.warning({ message: '内容含格式不能超过 ' + props.maxlength + ' 字，请缩短内容', grouping: true })
  return true
}

function sync(source = '') {
  if (!editor) return
  lastSource = source
  editor.setContents(readMarkdown(source), 'silent')
  editor.history.clear()
  active.value = []
}

function refreshTools() {
  const range = editor?.getSelection()
  if (!range || !editor) {
    active.value = []
    return
  }
  const { bold, mdBlock } = editor.getFormat(range)
  const prefix = typeof mdBlock === 'string' ? mdBlock : ''
  active.value = [bold ? '**' : '', prefix.startsWith('#') ? '## ' : prefix.startsWith('>') ? '> ' : prefix ? '- ' : '']
}

function changed(change: Delta, previous: Delta) {
  if (!editor) return
  const value = writeMarkdown(editor.getContents())
  if (exceedsLimit(value)) {
    editor.updateContents(change.invert(previous), 'silent')
    return
  }
  lastSource = value
  model.value = value
  nextTick(refreshTools)
}

onMounted(() => {
  editor = new Quill(surface.value!, {
    formats: ['bold', 'mdBlock'],
    modules: { toolbar: false, uploader: { mimetypes: [] }, history: { userOnly: true } },
    placeholder: props.placeholder,
    readOnly: disabled.value
  })
  editor.root.setAttribute('role', 'textbox')
  editor.root.setAttribute('aria-multiline', 'true')
  editor.root.setAttribute('aria-label', props.placeholder)
  sync(model.value)
  editor.on('text-change', changed)
  editor.on('selection-change', refreshTools)
})
onBeforeUnmount(() => {
  editor?.off('text-change', changed)
  editor?.off('selection-change', refreshTools)
  editor = undefined
})
watch(disabled, value => editor?.enable(!value))
watch(model, value => {
  if (mode.value === 'edit' && (value ?? '') !== lastSource) sync(value)
})

function toggle(view: 'preview' | 'source') {
  mode.value = mode.value === view ? 'edit' : view
  if (mode.value === 'edit' && lastSource !== (model.value ?? '')) sync(model.value)
}

async function format(mark: string) {
  if (disabled.value || mode.value === 'preview') return
  if (mode.value === 'source') {
    const field = input.value?.textarea
    if (!field) return
    const edit = formatSelection(field.value, field.selectionStart, field.selectionEnd, mark)
    if (exceedsLimit(edit.value)) return
    model.value = edit.value
    await nextTick()
    field.focus()
    field.setSelectionRange(edit.start, edit.end)
    return
  }
  if (!editor) return
  const { index, length } = editor.getSelection(true)
  editor.history.cutoff()
  if (mark === '**') {
    editor.format('bold', !editor.getFormat(index, length).bold, 'user')
  } else {
    const doc = editor.getContents()
    const edit = blockEdit(doc, index, index + length, mark)
    if (exceedsLimit(writeMarkdown(edit.doc))) return
    editor.updateContents(doc.diff(edit.doc), 'user')
    editor.setSelection(edit.start, edit.end - edit.start, 'silent')
  }
  editor.history.cutoff()
  refreshTools()
}

function editorKey(event: KeyboardEvent) {
  if (!editor || disabled.value || event.isComposing || event.keyCode === 229) return
  if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'b') {
    event.preventDefault()
    event.stopPropagation()
    format('**')
    return
  }
  // 标题末尾换行后回到正文。空列表项和空引用再按一次回车退出该格式。
  if (!['Enter', 'Backspace'].includes(event.key)) return
  const range = editor.getSelection()
  if (!range || range.length) return
  const prefix = editor.getFormat(range).mdBlock
  if (typeof prefix !== 'string') return
  const [line, offset] = editor.getLine(range.index)
  if (!line) return
  if (event.key === 'Backspace' ? offset === 0 : line.length() === 1) {
    editor.formatLine(range.index, 1, 'mdBlock', false, 'user')
  } else if (event.key === 'Enter' && prefix.startsWith('#') && offset === line.length() - 1) {
    editor.updateContents(new Delta().retain(range.index).insert('\n', { mdBlock: prefix }).retain(1, { mdBlock: null }), 'user')
    editor.setSelection(range.index + 1, 0, 'silent')
  } else return
  event.preventDefault()
  event.stopPropagation()
  refreshTools()
}

function pasteMarkdown(event: ClipboardEvent) {
  if (!editor || disabled.value || !event.clipboardData) return
  const text = event.clipboardData.getData('text/plain')
  if (!text || !/(\*\*[^*\n]+\*\*|^(#{1,3}|[-*+]|\d{1,6}\.|>)[ \t])/m.test(text)) return
  event.preventDefault()
  event.stopPropagation()
  const { index, length } = editor.getSelection(true)
  const doc = readMarkdown(text)
  const last = doc.ops.at(-1)?.attributes?.mdBlock
  const pasted = doc.slice(0, doc.length() - 1)
  const change = new Delta().retain(index).delete(length).concat(pasted)
  if (last && editor.getText(index + length, 1) === '\n') change.retain(1, { mdBlock: last })
  if (exceedsLimit(writeMarkdown(editor.getContents().compose(change)))) return
  editor.updateContents(change, 'user')
  editor.setSelection(index + pasted.length(), 0, 'silent')
}
</script>

<style scoped>
.md-editor {
  width: 100%;
  overflow: hidden;
  border-radius: var(--el-border-radius-base);
  border: 1px solid var(--el-border-color);
  background: var(--el-bg-color);
}
.md-editor:focus-within { border-color: var(--el-color-primary); }
.md-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  background: var(--el-fill-color-light);
  border-bottom: 1px solid var(--el-border-color-lighter);
  padding: 5px 7px;
}
.md-tools .el-button { margin: 0; padding: 5px 7px; }
.md-tools .el-button:first-child { font-weight: 700; }
.md-tools .el-button[aria-pressed="true"] {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}
.md-views { display: flex; align-items: center; margin-left: auto; }
.md-views button {
  border: 0;
  background: none;
  color: var(--el-color-primary);
  cursor: pointer;
  font-size: 13px;
  padding: 4px 7px;
}
.md-editor :deep(.el-textarea__inner) { box-shadow: none; padding: 10px 12px; line-height: 1.6; }
.md-surface.ql-container { font: inherit; border: 0; height: auto; }
.md-surface :deep(.ql-editor), .md-preview {
  box-sizing: content-box;
  min-height: var(--md-height);
  max-height: 23em;
  overflow: auto;
  padding: 10px 12px;
  color: var(--el-text-color-regular);
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  outline: none;
}
.md-surface :deep(.ql-editor) { cursor: text; position: relative; height: auto; }
.md-surface :deep(.ql-editor p) { margin: 0; padding: 0; }
.md-surface :deep(.ql-editor strong) { font-weight: 700; }
.md-surface :deep(.ql-blank::before) {
  content: attr(data-placeholder);
  position: absolute;
  pointer-events: none;
  font-style: normal;
  color: var(--el-text-color-placeholder);
  left: 12px;
}
.md-surface :deep(p[data-md-block]) { padding-left: 1.65em; position: relative; }
.md-surface :deep(p[data-md-block]::before) { content: attr(data-md-block); position: absolute; left: 0; font-weight: 600; }
.md-surface :deep(p:is([data-md-block^="-"], [data-md-block^="+"], [data-md-block^="*"])::before) { content: '•'; }
.md-surface :deep(p[data-md-block^="#"]) { padding-left: 0; font-size: 1.14em; font-weight: 700; margin: .65em 0 .25em; }
.md-surface :deep(p[data-md-block^="#"]:first-child) { margin-top: 0; }
.md-surface :deep(p[data-md-block^=">"]) { border-left: 3px solid #82a9ec; padding-left: .8em; margin: .35em 0; }
.md-surface :deep(p:is([data-md-block^="#"], [data-md-block^=">"])::before) { content: none; }
.md-preview > span { color: var(--el-text-color-placeholder); }
.md-disabled .md-surface :deep(.ql-editor) { cursor: not-allowed; background: var(--el-disabled-bg-color); }
</style>
