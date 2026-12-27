import Delta from 'quill-delta'
import { markdownLines } from '../../utils/markdown.js'

// Quill 的段落格式在行末换行符上，源码的段落前缀在行首。
// 保留原有的标题级别、列表编号和空白，修改正文时不重排整篇文章。
export function readMarkdown(source) {
  const value = String(source ?? '').replace(/\r\n?/g, '\n')
  const raw = value.split('\n')
  const doc = new Delta()
  markdownLines(value).forEach(({ type, spans }, i) => {
    const prefix = type === 'paragraph' ? '' : raw[i].match(/^\S+[ \t]+/)[0]
    for (const { text, bold } of spans) doc.insert(text, bold ? { bold: true } : undefined)
    doc.insert('\n', prefix ? { mdBlock: prefix } : undefined)
  })
  return doc
}

// pos 是正文位置，raw 是包含 Markdown 符号的源码位置。
function visitText(doc, visit, includeEmpty = true) {
  let pos = 0
  let raw = 0
  function add(token, visible) {
    visit(token, visible, pos, raw)
    raw += token.length
    if (visible) pos += token.length
  }
  doc.eachLine((line, attrs) => {
    // 空白行可预选样式，真正写入正文后才保存 Markdown 前缀。
    if (attrs.mdBlock && (includeEmpty || line.ops.some(op => op.insert.trim()))) add(attrs.mdBlock, false)
    for (const op of line.ops) {
      if (op.attributes?.bold) add('**', false)
      add(op.insert, true)
      if (op.attributes?.bold) add('**', false)
    }
    add('\n', true)
  })
}

export function writeMarkdown(doc, includeEmpty = false) {
  let source = ''
  visitText(doc, token => { source += token }, includeEmpty)
  return source.slice(0, -1)
}

function sameBlock(prefix, mark) {
  return mark === '## ' ? prefix.startsWith('#') : prefix.trim() === mark.trim()
}

// 起止位置均以可见文字为准。选区止于下一行行首时不把下一行算进去。
export function blockEdit(doc, start, end, mark) {
  const lines = []
  let offset = 0
  doc.eachLine((line, attrs) => {
    const finish = offset + line.length()
    const selected = start <= finish && (end > offset || (end === start && start >= offset))
    lines.push({ offset, finish, prefix: attrs.mdBlock || '', selected, line })
    offset = finish + 1
  })
  const selected = lines.filter(item => item.selected)
  const remove = selected.every(item => sameBlock(item.prefix, mark) || (!item.line.length() && selected.length > 1))
  const next = new Delta()
  let shift = 0
  function append(line, prefix) {
    for (const op of line.ops) next.push(op)
    next.insert('\n', prefix ? { mdBlock: prefix } : undefined)
  }
  for (const item of lines) {
    const { line, prefix, offset, finish } = item
    if (!item.selected || (!line.length() && selected.length > 1)) {
      append(line, prefix)
      continue
    }
    // 局部小标题单独成段。切分有字重的文本时，每段都保留原来的字重。
    if (mark === '## ' && end > start && line.length()) {
      const from = Math.max(start, offset) - offset
      const to = Math.min(end, finish) - offset
      if (from === to) {
        append(line, prefix)
        continue
      }
      if (from > 0) {
        append(line.slice(0, from), prefix)
        shift = 1
      }
      append(line.slice(from, to), remove ? '' : mark)
      if (to < line.length()) append(line.slice(to), prefix)
    } else {
      append(line, remove ? '' : mark)
    }
  }
  return { doc: next, start: start + shift, end: end + shift }
}

function visibleOffset(doc, index) {
  let result = 0
  visitText(doc, (token, visible, pos, raw) => {
    if (visible && index >= raw) result = pos + Math.min(index - raw, token.length)
  })
  return result
}

function sourceOffset(doc, index, end) {
  let result
  visitText(doc, (token, visible, pos, raw) => {
    if (!visible || index < pos || index > pos + token.length) return
    if (result === undefined || !end) result = raw + index - pos
  })
  return result ?? 0
}

// 源码模式与可视编辑共用段落切分规则。
export function formatSelection(value, start, end, mark) {
  const doc = readMarkdown(value)
  const from = visibleOffset(doc, start)
  const to = visibleOffset(doc, end)
  let edit
  if (mark !== '**') {
    edit = blockEdit(doc, from, to, mark)
  } else if (from === to) {
    const text = '加粗文字'
    edit = { doc: doc.compose(new Delta().retain(from).insert(text, { bold: true })), start: from, end: from + text.length }
  } else {
    const delta = new Delta().retain(from)
    const selected = doc.slice(from, to)
    const remove = selected.ops.every(op => op.attributes?.bold || !op.insert.trim())
    for (const op of selected.ops) {
      for (const part of op.insert.split(/(\n)/)) {
        if (part) delta.retain(part.length, part === '\n' ? undefined : { bold: remove ? null : true })
      }
    }
    edit = { doc: doc.compose(delta), start: from, end: to }
  }
  const left = sourceOffset(edit.doc, edit.start, false)
  const right = edit.start === edit.end ? left : sourceOffset(edit.doc, edit.end, true)
  return { value: writeMarkdown(edit.doc, true), start: left, end: right }
}
