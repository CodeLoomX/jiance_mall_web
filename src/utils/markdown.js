// 两个客户端独立构建，保持与另一个仓库的 utils/markdown.js 一致。
// 只提取排版信息。用户输入始终是文本，不能指定 HTML 标签、属性或资源地址。
const block = /^(#{1,3}|[-*+]|\d{1,6}\.|>)[ \t]+(\S.*)$/

function parseLine(line) {
  const match = block.exec(line)
  const prefix = match?.[1] || ''
  const body = match ? match[2] : line
  const type = prefix.startsWith('#') ? 'heading' : prefix === '>' ? 'quote' : prefix ? 'list' : 'paragraph'
  const marker = type === 'list' ? (prefix.endsWith('.') ? prefix : '•') : ''
  const spans = []
  let start = 0
  for (const part of body.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    if (part.index > start) spans.push({ text: body.slice(start, part.index), bold: false })
    spans.push({ text: part[1], bold: true })
    start = part.index + part[0].length
  }
  if (start < body.length) spans.push({ text: body.slice(start), bold: false })
  return { type, marker, spans }
}

export function markdownLines(value) {
  return String(value ?? '').split(/\r\n?|\n/).map(parseLine)
}

export function plainText(value) {
  return markdownLines(value).map(line => line.spans.map(span => span.text).join('')).join('\n')
}
