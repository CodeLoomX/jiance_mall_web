import test from 'node:test'
import assert from 'node:assert/strict'
import { blockEdit, formatSelection, readMarkdown, writeMarkdown } from '../src/components/Operations/formatSelection.js'
import { markdownLines, plainText } from '../src/utils/markdown.js'

test('选中加粗，保持选区，再次点击还原', () => {
  const { value, start, end } = formatSelection('了解学院', 2, 4, '**')
  assert.equal(value, '了解**学院**')
  assert.equal(value.slice(start, end), '学院')
  assert.deepEqual(formatSelection(value, start, end, '**'), { value: '了解学院', start: 2, end: 4 })
})

test('整行切换列表、引用和标题，选区结束于下一行行首时不多处理一行', () => {
  const text = '甲\n乙\n丙'
  const list = formatSelection(text, 0, 4, '- ')
  assert.equal(list.value, '- 甲\n- 乙\n丙')
  assert.equal(formatSelection(list.value, list.start, list.end, '- ').value, text)
  assert.equal(formatSelection(list.value, 2, 2, '## ').value, '## 甲\n- 乙\n丙')
  assert.equal(formatSelection('', 0, 0, '> ').start, 2)
})

test('加粗列表不破坏原有段落结构，预览只输出文本', () => {
  const text = '- **甲**\n- 乙\n\n> <img>'
  const { value } = formatSelection(text, 0, text.length, '**')
  assert.equal(value, '- **甲**\n- **乙**\n\n> **<img>**')
  assert.equal(plainText(value), '甲\n乙\n\n<img>')
  assert.deepEqual(markdownLines(value).map(line => line.type), ['list', 'list', 'paragraph', 'quote'])
})

test('选中标题单独成段，前后正文和原有字重不变，操作一次可撤销', () => {
  const text = '围绕**园区网络**进行设备配置练习'
  const before = readMarkdown(text)
  const { doc, start, end } = blockEdit(before, 8, 12, '## ')
  const source = writeMarkdown(doc)
  assert.equal(source, '围绕**园区网络**进行\n## 设备配置\n练习')
  assert.equal(plainText(source).slice(start, end), '设备配置')
  assert.deepEqual(markdownLines(source).map(line => line.type), ['paragraph', 'heading', 'paragraph'])
  const change = before.diff(doc)
  assert.equal(writeMarkdown(before.compose(change)), source)
  assert.equal(writeMarkdown(doc.compose(change.invert(before))), text)
})

test('段首和段尾小标题不额外插入空行，光标设标题只影响所在段', () => {
  const value = '之前\n实训特色跟随正文\n之后'
  assert.equal(formatSelection(value, 3, 7, '## ').value, '之前\n## 实训特色\n跟随正文\n之后')
  assert.equal(formatSelection(value, 7, 11, '## ').value, '之前\n实训特色\n## 跟随正文\n之后')
  const heading = formatSelection(value, 6, 6, '## ')
  assert.equal(heading.value, '之前\n## 实训特色跟随正文\n之后')
  assert.equal(formatSelection(heading.value, heading.start, heading.end, '## ').value, value)
})

test('从加粗片段中只取消一部分，或只截取中间词语为标题', () => {
  const source = '前文**园区网络规划**后文'
  const i = source.indexOf('网络')
  const partial = formatSelection(source, i, i + 2, '**')
  assert.equal(partial.value, '前文**园区**网络**规划**后文')
  assert.equal(formatSelection(partial.value, partial.start, partial.end, '**').value, source)
  const heading = formatSelection(source, i, i + 2, '## ')
  assert.equal(heading.value, '前文**园区**\n## **网络**\n**规划**后文')
  assert.equal(heading.value.slice(heading.start, heading.end), '网络')
})

test('源码和可视编辑往返保留编号、标题层级、引用、空行和纯文本', () => {
  const source = '# 总览\n\n### 实训特色\n12. **设备配置**\n+ 排查\n> 注：<img>\n**甲**和**乙**\n'
  assert.equal(writeMarkdown(readMarkdown(source)), source)
  assert.equal(writeMarkdown(readMarkdown(source.replaceAll('\n', '\r\n'))), source)
  assert.equal(writeMarkdown(readMarkdown('')), '')
})

test('空白段落预选小标题，不向预览和小程序输出空标题符号', () => {
  const value = '网络\n\n**设备**配置与运维'
  const edit = blockEdit(readMarkdown(value), 3, 3, '## ')
  assert.equal(edit.doc.ops.some(op => op.attributes?.mdBlock === '## '), true)
  assert.equal(writeMarkdown(edit.doc), value)
})
